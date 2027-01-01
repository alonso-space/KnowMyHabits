import type { PoolClient } from "pg";
import pool from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import type { ImportData } from "../utils/importData.ts";

// Borrar estas tablas arrastra por CASCADE los check-ins, fotos, entradas e ítems.
// wallets va aparte: solo se borra si el archivo las trae
const USER_TABLES = ["workouts", "sleep_logs", "streaks", "meals", "meal_presets", "foods", "body_profiles", "weight_logs"];

// Inserta una fila; los nombres de tabla y columnas son fijos del código y los valores van parametrizados
async function insert(client: PoolClient, table: string, row: Record<string, unknown>, returning?: string): Promise<number> {
  const columns = Object.keys(row);
  const placeholders = columns.map((_column, index) => `$${index + 1}`);
  const result = await client.query(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")})${returning ? ` RETURNING ${returning}` : ""}`,
    Object.values(row),
  );
  return returning ? result.rows[0][returning] : 0;
}

async function insertAll(client: PoolClient, user_id: number, data: ImportData): Promise<void> {
  // Los ids del archivo pueden pertenecer a otra persona en esta base: se generan nuevos y se traducen
  const streakIds = new Map<number, number>();
  const foodIds = new Map<number, number>();
  const mealIds = new Map<number, number>();
  const presetIds = new Map<number, number>();
  const walletIds = new Map<number, number>();
  const tagIds = new Map<number, number>();
  await client.query("UPDATE users SET bio = $2 WHERE id_user = $1", [user_id, data.bio]);
  for (const row of data.workouts) await insert(client, "workouts", { user_id, ...row });
  for (const row of data.sleep_logs) await insert(client, "sleep_logs", { user_id, ...row });
  for (const row of data.weight_logs) await insert(client, "weight_logs", { user_id, ...row });
  if (data.body_profile) await insert(client, "body_profiles", { user_id, ...data.body_profile });
  for (const { old_id, ...row } of data.streaks) streakIds.set(old_id, await insert(client, "streaks", { user_id, ...row }, "id_streak"));
  for (const row of data.streak_checkins) await insert(client, "streak_checkins", { ...row, streak_id: streakIds.get(row.streak_id) });
  for (const { old_id, ...row } of data.foods) foodIds.set(old_id, await insert(client, "foods", { user_id, ...row }, "id_food"));
  for (const row of data.food_images) await insert(client, "food_images", { ...row, food_id: foodIds.get(row.food_id) });
  for (const { old_id, ...row } of data.meals) mealIds.set(old_id, await insert(client, "meals", { user_id, ...row }, "id_meal"));
  for (const row of data.meal_entries) {
    const food_id = row.food_id === null ? null : foodIds.get(row.food_id);
    await insert(client, "meal_entries", { user_id, ...row, meal_id: mealIds.get(row.meal_id), food_id });
  }
  for (const { old_id, ...row } of data.meal_presets) presetIds.set(old_id, await insert(client, "meal_presets", { user_id, ...row }, "id_meal_preset"));
  for (const row of data.meal_preset_items) {
    await insert(client, "meal_preset_items", { ...row, preset_id: presetIds.get(row.preset_id), food_id: foodIds.get(row.food_id) });
  }
  for (const { old_id, ...row } of data.wallets ?? []) walletIds.set(old_id, await insert(client, "wallets", { user_id, ...row }, "id_wallet"));
  for (const { old_id, ...row } of data.tags) tagIds.set(old_id, await insert(client, "tags", { user_id, ...row }, "id_tag"));
  for (const { tag_ids, ...row } of data.transactions) {
    const transaction_id = await insert(client, "transactions", { ...row, wallet_id: walletIds.get(row.wallet_id) }, "id_transaction");
    for (const tag_id of tag_ids) await insert(client, "transaction_tags", { transaction_id, tag_id: tagIds.get(tag_id) });
  }
}

// Reemplaza todos los datos del usuario en una transacción: si algo falla, queda como estaba
async function replaceData(user_id: number, data: ImportData): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const table of USER_TABLES) await client.query(`DELETE FROM ${table} WHERE user_id = $1`, [user_id]);
    if (data.wallets !== null) {
      for (const table of ["wallets", "tags"]) await client.query(`DELETE FROM ${table} WHERE user_id = $1`, [user_id]);
    }
    await insertAll(client, user_id, data);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    // Clases 22 y 23 de Postgres: dato fuera de rango o restricción rota (por ejemplo, dos pesos el mismo día)
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^2[23]/.test(code)) {
      throw new HttpError(400, "El archivo no es válido: tiene datos repetidos o fuera de rango.");
    }
    throw error;
  } finally {
    client.release();
  }
}

export default { replaceData };
