import pool from "../database/pool.ts";
import { FORMAT_VERSION } from "../utils/importData.ts";
import { NUTRIENT_SELECT } from "../utils/nutrients.ts";

// Consultas fijas: el único valor que cambia es el id del usuario y va siempre parametrizado.
// NUMERIC se convierte con ::float8 (pg lo entrega como texto) y las fotos van en base64
const SQL = {
  user: `SELECT u.username, r.role_name AS role, u.bio, u.registered_at
         FROM users u JOIN roles r ON r.id_role = u.role_id
         WHERE u.id_user = $1`,
  workouts: `SELECT id_workout, workout_date, duration_minutes, notes, intensity, exercise_types
             FROM workouts WHERE user_id = $1 ORDER BY workout_date, id_workout`,
  sleepLogs: `SELECT id_sleep_log, sleep_date, bedtime, wake_time
              FROM sleep_logs WHERE user_id = $1 ORDER BY sleep_date`,
  streaks: `SELECT id_streak, name, description, goal, flame_color, extinguished_on
            FROM streaks WHERE user_id = $1 ORDER BY id_streak`,
  streakCheckins: `SELECT c.streak_id, c.checkin_date
                   FROM streak_checkins c JOIN streaks s ON s.id_streak = c.streak_id
                   WHERE s.user_id = $1 ORDER BY c.streak_id, c.checkin_date`,
  foods: `SELECT id_food, name, serving_size::float8 AS serving_size, serving_unit,
                 servings_per_pack::float8 AS servings_per_pack, calories, protein_g::float8 AS protein_g,
                 fat_g::float8 AS fat_g, saturated_fat_g::float8 AS saturated_fat_g, carbs_g::float8 AS carbs_g,
                 sugars_g::float8 AS sugars_g, sodium_mg::float8 AS sodium_mg,
                 monounsaturated_fat_g::float8 AS monounsaturated_fat_g, polyunsaturated_fat_g::float8 AS polyunsaturated_fat_g,
                 trans_fat_g::float8 AS trans_fat_g, cholesterol_mg::float8 AS cholesterol_mg, fiber_g::float8 AS fiber_g,
                 sugar_alcohols_g::float8 AS sugar_alcohols_g
          FROM foods WHERE user_id = $1 ORDER BY id_food`,
  foodImages: `SELECT i.food_id, i.content_type, encode(i.data, 'base64') AS data_base64
               FROM food_images i JOIN foods f ON f.id_food = i.food_id
               WHERE f.user_id = $1 ORDER BY i.food_id`,
  meals: `SELECT id_meal, meal_date, name FROM meals WHERE user_id = $1 ORDER BY meal_date, id_meal`,
  mealEntries: `SELECT id_meal_entry, meal_id, food_id, meal_date, name, servings::float8 AS servings,
                       calories, protein_g::float8 AS protein_g, ${NUTRIENT_SELECT}
                FROM meal_entries WHERE user_id = $1 ORDER BY meal_date, id_meal_entry`,
  bodyProfile: `SELECT height_cm, birth_date, sex, activity_level, goal_weight_kg::float8 AS goal_weight_kg, goal_rate_kg_week::float8 AS goal_rate_kg_week FROM body_profiles WHERE user_id = $1`,
  weightLogs: `SELECT id_weight_log, weigh_date, weight_kg::float8 AS weight_kg
               FROM weight_logs WHERE user_id = $1 ORDER BY weigh_date`,
  mealPresets: `SELECT id_meal_preset, name FROM meal_presets WHERE user_id = $1 ORDER BY id_meal_preset`,
  mealPresetItems: `SELECT i.preset_id, i.food_id, i.servings::float8 AS servings
                    FROM meal_preset_items i JOIN meal_presets p ON p.id_meal_preset = i.preset_id
                    WHERE p.user_id = $1 ORDER BY i.preset_id, i.id_meal_preset_item`,
  wallets: `SELECT id_wallet, name, currency FROM wallets WHERE user_id = $1 ORDER BY id_wallet`,
  tags: `SELECT id_tag, name, color FROM tags WHERE user_id = $1 ORDER BY id_tag`,
  transactions: `SELECT t.wallet_id, t.kind, t.amount::float8 AS amount, t.transaction_date, t.description,
                        ARRAY(SELECT tag_id FROM transaction_tags x WHERE x.transaction_id = t.id_transaction ORDER BY tag_id) AS tag_ids
                 FROM transactions t JOIN wallets w ON w.id_wallet = t.wallet_id
                 WHERE w.user_id = $1 ORDER BY t.wallet_id, t.transaction_date, t.id_transaction`,
} as const;

async function rows(sql: string, id_user: number): Promise<unknown[]> {
  const result = await pool.query(sql, [id_user]);
  return result.rows;
}

// Todo lo que la app guarda de la cuenta, sin el hash de la contraseña. Las tablas se relacionan
// por los mismos ids que usa la API (por ejemplo meal_entries.food_id apunta a foods.id_food)
async function exportData(id_user: number): Promise<Record<string, unknown>> {
  const [user, workouts, sleepLogs, streaks, streakCheckins, foods, foodImages, meals, mealEntries, bodyProfile, weightLogs, mealPresets, mealPresetItems, wallets, transactions, tags] =
    await Promise.all([
      rows(SQL.user, id_user),
      rows(SQL.workouts, id_user),
      rows(SQL.sleepLogs, id_user),
      rows(SQL.streaks, id_user),
      rows(SQL.streakCheckins, id_user),
      rows(SQL.foods, id_user),
      rows(SQL.foodImages, id_user),
      rows(SQL.meals, id_user),
      rows(SQL.mealEntries, id_user),
      rows(SQL.bodyProfile, id_user),
      rows(SQL.weightLogs, id_user),
      rows(SQL.mealPresets, id_user),
      rows(SQL.mealPresetItems, id_user),
      rows(SQL.wallets, id_user),
      rows(SQL.transactions, id_user),
      rows(SQL.tags, id_user),
    ]);
  return {
    format_version: FORMAT_VERSION,
    exported_at: new Date().toISOString(),
    user: user.at(0) ?? null,
    workouts,
    sleep_logs: sleepLogs,
    streaks,
    streak_checkins: streakCheckins,
    foods,
    food_images: foodImages,
    meals,
    meal_entries: mealEntries,
    body_profile: bodyProfile.at(0) ?? null,
    weight_logs: weightLogs,
    meal_presets: mealPresets,
    meal_preset_items: mealPresetItems,
    wallets,
    transactions,
    tags,
  };
}

export default { exportData };
