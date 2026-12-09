import pool from "../database/pool.ts";
import type { PresetInput } from "../utils/validators.ts";

export type PresetItem = { food_id: number; name: string; servings: number; calories: number };

export type Preset = { id_meal_preset: number; name: string; items: PresetItem[] };

// Crea el preset y sus alimentos en una transacción. Cada alimento se inserta filtrando por user_id:
// si alguno no es del usuario no inserta nada y se devuelve null (404)
async function createPreset(id_user: number, input: PresetInput): Promise<{ id_meal_preset: number; name: string } | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = await client.query<{ id_meal_preset: number }>(
      "INSERT INTO meal_presets (user_id, name) VALUES ($1, $2) RETURNING id_meal_preset",
      [id_user, input.name],
    );
    const id_meal_preset = created.rows[0].id_meal_preset;
    for (const item of input.items) {
      const result = await client.query(
        "INSERT INTO meal_preset_items (preset_id, food_id, servings) SELECT $1, id_food, $3::numeric FROM foods WHERE id_food = $2 AND user_id = $4",
        [id_meal_preset, item.food_id, item.servings, id_user],
      );
      if (result.rowCount === 0) {
        await client.query("ROLLBACK");
        return null;
      }
    }
    await client.query("COMMIT");
    return { id_meal_preset, name: input.name };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Las calorías de cada alimento se calculan con el valor actual del catálogo
async function listPresets(id_user: number): Promise<Preset[]> {
  const presets = await pool.query<{ id_meal_preset: number; name: string }>(
    "SELECT id_meal_preset, name FROM meal_presets WHERE user_id = $1 ORDER BY name, id_meal_preset",
    [id_user],
  );
  const items = await pool.query<PresetItem & { preset_id: number }>(
    `SELECT i.preset_id, i.food_id, f.name, i.servings::float8 AS servings, round(f.calories * i.servings)::int AS calories
     FROM meal_preset_items i
     JOIN meal_presets p ON p.id_meal_preset = i.preset_id
     JOIN foods f ON f.id_food = i.food_id
     WHERE p.user_id = $1
     ORDER BY i.id_meal_preset_item`,
    [id_user],
  );
  return presets.rows.map((preset) => ({
    ...preset,
    items: items.rows.filter((item) => item.preset_id === preset.id_meal_preset).map(({ preset_id, ...item }) => item),
  }));
}

// Devuelve lo necesario para registrar el preset como comida, o null si no existe o no es del usuario
async function getPresetMealInput(id_meal_preset: number, id_user: number): Promise<{ name: string; items: { food_id: number; servings: number }[] } | null> {
  const preset = await pool.query<{ name: string }>(
    "SELECT name FROM meal_presets WHERE id_meal_preset = $1 AND user_id = $2",
    [id_meal_preset, id_user],
  );
  if (preset.rows.length === 0) return null;
  const items = await pool.query<{ food_id: number; servings: number }>(
    "SELECT food_id, servings::float8 AS servings FROM meal_preset_items WHERE preset_id = $1 ORDER BY id_meal_preset_item",
    [id_meal_preset],
  );
  return { name: preset.rows[0].name, items: items.rows };
}

async function deletePreset(id_meal_preset: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM meal_presets WHERE id_meal_preset = $1 AND user_id = $2", [id_meal_preset, id_user]);
  return (result.rowCount ?? 0) > 0;
}

export default { createPreset, listPresets, getPresetMealInput, deletePreset };
