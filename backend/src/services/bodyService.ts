import pool from "../database/pool.ts";
import { ageOn, bmiCategory, calcBmi, calcMaintenanceCalories } from "../utils/bodyMetrics.ts";
import type { BmiCategory } from "../utils/bodyMetrics.ts";
import type { BodyProfileInput, WeightLogInput } from "../utils/validators.ts";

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
async function getSummary(id_user: number): Promise<BodySummary> {
  const profileResult = await pool.query<BodyProfileInput>(
    "SELECT height_cm, birth_date, sex, activity_level FROM body_profiles WHERE user_id = $1",
    [id_user],
  );
  const weightResult = await pool.query<WeightLog>(
    `SELECT ${WEIGHT_COLUMNS} FROM weight_logs WHERE user_id = $1 ORDER BY weigh_date DESC LIMIT 1`,
    [id_user],
  );
  const profile = profileResult.rows.at(0) ?? null;
  const weight = weightResult.rows.at(0) ?? null;
  const summary: BodySummary = { profile, age: null, weigh_date: weight?.weigh_date ?? null, weight_kg: weight?.weight_kg ?? null, bmi: null, bmi_category: null, maintenance_calories: null };
  if (!profile) return summary;
  summary.age = ageOn(profile.birth_date, new Date().toISOString().slice(0, 10));
  if (!weight) return summary;
  summary.bmi = calcBmi(weight.weight_kg, profile.height_cm);
  if (summary.age < 18) return summary;
  summary.bmi_category = bmiCategory(summary.bmi);
  summary.maintenance_calories = calcMaintenanceCalories({ weight_kg: weight.weight_kg, height_cm: profile.height_cm, age: summary.age, sex: profile.sex, activity_level: profile.activity_level });
  return summary;
}

export default { saveProfile, saveWeightLog, getWeightStats, deleteWeightLog, getSummary };
