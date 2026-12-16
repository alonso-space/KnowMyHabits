import pool from "../database/pool.ts";
import { ageOn, bmiCategory, calcBmi, calcGoalPlan, calcMaintenanceCalories, calcNutrientTargets } from "../utils/bodyMetrics.ts";
import type { BmiCategory, GoalPlan, NutrientTargets } from "../utils/bodyMetrics.ts";
import { HttpError } from "../utils/httpError.ts";
import { assertGoalAllowed } from "../utils/validators.ts";
import type { BodyGoalInput, BodyProfileInput, WeightLogInput } from "../utils/validators.ts";

export type WeightLog = WeightLogInput & { id_weight_log: number };

export type BodySummary = {
  profile: BodyProfileInput | null;
  age: number | null;
  weigh_date: string | null;
  weight_kg: number | null;
  bmi: number | null;
  // Categoría y meta de calorías solo para adultos: en menores el IMC se interpreta con percentiles
  bmi_category: BmiCategory | null;
  maintenance_calories: number | null;
  goal: BodyGoalInput | null;
  plan: GoalPlan | null;
  // Lo que se muestra en Comidas: el plan si hay objetivo, y si no el mantenimiento
  daily_target_calories: number | null;
  // Solo para adultos con perfil: en menores las metas de adultos no aplican
  nutrient_targets: NutrientTargets | null;
};

// Constante fija, sin datos del usuario; el ::float8 convierte el NUMERIC (texto en pg) a número
const WEIGHT_COLUMNS = "id_weight_log, weigh_date, weight_kg::float8 AS weight_kg";

async function saveProfile(id_user: number, input: BodyProfileInput): Promise<BodyProfileInput> {
  const result = await pool.query<BodyProfileInput>(
    `INSERT INTO body_profiles (user_id, height_cm, birth_date, sex, activity_level)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id)
     DO UPDATE SET height_cm = EXCLUDED.height_cm, birth_date = EXCLUDED.birth_date, sex = EXCLUDED.sex, activity_level = EXCLUDED.activity_level
     RETURNING height_cm, birth_date, sex, activity_level`,
    [id_user, input.height_cm, input.birth_date, input.sex, input.activity_level],
  );
  return result.rows[0];
}

async function getSummary(id_user: number): Promise<BodySummary> {
  const summary = await buildSummary(id_user);
  if (summary.profile && summary.age !== null && summary.age >= 18) {
    summary.nutrient_targets = calcNutrientTargets({ calories: summary.daily_target_calories, weight_kg: summary.weight_kg, height_cm: summary.profile.height_cm, activity_level: summary.profile.activity_level });
  }
  return summary;
}

async function saveGoal(id_user: number, goal: BodyGoalInput): Promise<BodyGoalInput> {
  const profile = await pool.query<{ height_cm: number; birth_date: string }>("SELECT height_cm, birth_date FROM body_profiles WHERE user_id = $1", [id_user]);
  if (profile.rows.length === 0) throw new HttpError(409, "Completa tu perfil antes de fijar un objetivo.");
  assertGoalAllowed(goal, profile.rows[0]);
  await pool.query("UPDATE body_profiles SET goal_weight_kg = $2, goal_rate_kg_week = $3 WHERE user_id = $1", [id_user, goal.target_weight_kg, goal.weekly_rate_kg]);
  return goal;
}

async function removeGoal(id_user: number): Promise<void> {
  await pool.query("UPDATE body_profiles SET goal_weight_kg = NULL, goal_rate_kg_week = NULL WHERE user_id = $1", [id_user]);
}

// Un peso por fecha: guardar de nuevo la misma fecha lo corrige en vez de duplicarlo
async function saveWeightLog(id_user: number, input: WeightLogInput): Promise<WeightLog> {
  const result = await pool.query<WeightLog>(
    `INSERT INTO weight_logs (user_id, weigh_date, weight_kg)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, weigh_date)
     DO UPDATE SET weight_kg = EXCLUDED.weight_kg
     RETURNING ${WEIGHT_COLUMNS}`,
    [id_user, input.weigh_date, input.weight_kg],
  );
  return result.rows[0];
}

async function getWeightStats(id_user: number, from: string): Promise<{ days: WeightLog[] }> {
  const result = await pool.query<WeightLog>(
    `SELECT ${WEIGHT_COLUMNS} FROM weight_logs WHERE user_id = $1 AND weigh_date >= $2 ORDER BY weigh_date`,
    [id_user, from],
  );
  return { days: result.rows };
}

async function deleteWeightLog(id_weight_log: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM weight_logs WHERE id_weight_log = $1 AND user_id = $2", [id_weight_log, id_user]);
  return (result.rowCount ?? 0) > 0;
}

// El peso que cuenta es el más reciente, aunque sea anterior al rango que se esté viendo
async function buildSummary(id_user: number): Promise<BodySummary> {
  const profileResult = await pool.query<BodyProfileInput & { goal_weight_kg: number | null; goal_rate_kg_week: number | null }>(
    "SELECT height_cm, birth_date, sex, activity_level, goal_weight_kg::float8 AS goal_weight_kg, goal_rate_kg_week::float8 AS goal_rate_kg_week FROM body_profiles WHERE user_id = $1",
    [id_user],
  );
  const weightResult = await pool.query<WeightLog>(
    `SELECT ${WEIGHT_COLUMNS} FROM weight_logs WHERE user_id = $1 ORDER BY weigh_date DESC LIMIT 1`,
    [id_user],
  );
  const row = profileResult.rows.at(0);
  const weight = weightResult.rows.at(0) ?? null;
  const profile: BodyProfileInput | null = row ? { height_cm: row.height_cm, birth_date: row.birth_date, sex: row.sex, activity_level: row.activity_level } : null;
  const goal = row?.goal_weight_kg != null && row.goal_rate_kg_week != null ? { target_weight_kg: row.goal_weight_kg, weekly_rate_kg: row.goal_rate_kg_week } : null;
  const summary: BodySummary = { profile, age: null, weigh_date: weight?.weigh_date ?? null, weight_kg: weight?.weight_kg ?? null, bmi: null, bmi_category: null, maintenance_calories: null, goal, plan: null, daily_target_calories: null, nutrient_targets: null };
  if (!profile) return summary;
  summary.age = ageOn(profile.birth_date, new Date().toISOString().slice(0, 10));
  if (!weight) return summary;
  summary.bmi = calcBmi(weight.weight_kg, profile.height_cm);
  if (summary.age < 18) return summary;
  summary.bmi_category = bmiCategory(summary.bmi);
  summary.maintenance_calories = calcMaintenanceCalories({ weight_kg: weight.weight_kg, height_cm: profile.height_cm, age: summary.age, sex: profile.sex, activity_level: profile.activity_level });
  if (!goal) {
    summary.daily_target_calories = summary.maintenance_calories;
    return summary;
  }
  summary.plan = calcGoalPlan({ maintenance_calories: summary.maintenance_calories, sex: profile.sex, weight_kg: weight.weight_kg, target_weight_kg: goal.target_weight_kg, weekly_rate_kg: goal.weekly_rate_kg });
  summary.daily_target_calories = summary.plan.target_calories;
  return summary;
}

export default { saveProfile, saveGoal, removeGoal, saveWeightLog, getWeightStats, deleteWeightLog, getSummary };
