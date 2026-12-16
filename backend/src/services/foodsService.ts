import pool from "../database/pool.ts";
import type { ImageUpload } from "../utils/images.ts";
import type { FoodInput } from "../utils/validators.ts";

export type Food = FoodInput & { id_food: number; has_image: boolean };

// Para ordenar el catálogo: el id de la última comida donde se usó y cuántas veces (los ids solo crecen)
export type FoodListItem = Food & { last_entry_id: number | null; use_count: number };

// NUMERIC llega como texto desde pg; el ::float8 lo entrega como número. has_image evita cargar los bytes al listar.
// Constante fija, sin datos del usuario
const COLUMNS = `id_food, name, serving_size::float8 AS serving_size, serving_unit,
  servings_per_pack::float8 AS servings_per_pack, calories, protein_g::float8 AS protein_g,
  fat_g::float8 AS fat_g, saturated_fat_g::float8 AS saturated_fat_g, carbs_g::float8 AS carbs_g,
  sugars_g::float8 AS sugars_g, sodium_mg::float8 AS sodium_mg, monounsaturated_fat_g::float8 AS monounsaturated_fat_g,
  polyunsaturated_fat_g::float8 AS polyunsaturated_fat_g, trans_fat_g::float8 AS trans_fat_g,
  cholesterol_mg::float8 AS cholesterol_mg, fiber_g::float8 AS fiber_g, sugar_alcohols_g::float8 AS sugar_alcohols_g,
  EXISTS (SELECT 1 FROM food_images WHERE food_id = id_food) AS has_image`;

async function createFood(id_user: number, input: FoodInput): Promise<Food> {
  const result = await pool.query<Food>(
    `INSERT INTO foods (user_id, name, serving_size, serving_unit, servings_per_pack, calories,
                        protein_g, fat_g, saturated_fat_g, carbs_g, sugars_g, sodium_mg, monounsaturated_fat_g,
                        polyunsaturated_fat_g, trans_fat_g, cholesterol_mg, fiber_g, sugar_alcohols_g)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
     RETURNING ${COLUMNS}`,
    [
      id_user,
      input.name,
      input.serving_size,
      input.serving_unit,
      input.servings_per_pack,
      input.calories,
      input.protein_g,
      input.fat_g,
      input.saturated_fat_g,
      input.carbs_g,
      input.sugars_g,
      input.sodium_mg,
      input.monounsaturated_fat_g,
      input.polyunsaturated_fat_g,
      input.trans_fat_g,
      input.cholesterol_mg,
      input.fiber_g,
      input.sugar_alcohols_g,
    ],
  );
  return result.rows[0];
}

async function listFoods(id_user: number): Promise<FoodListItem[]> {
  const result = await pool.query<FoodListItem>(
    `SELECT ${COLUMNS}, usage.last_entry_id, coalesce(usage.use_count, 0) AS use_count
     FROM foods
     LEFT JOIN (
       SELECT food_id, max(id_meal_entry) AS last_entry_id, count(*)::int AS use_count
       FROM meal_entries WHERE user_id = $1 AND food_id IS NOT NULL GROUP BY food_id
     ) usage ON usage.food_id = foods.id_food
     WHERE foods.user_id = $1 ORDER BY name, id_food`,
    [id_user],
  );
  return result.rows;
}

// No toca las comidas ya registradas: cada entrada guardó sus propios valores
async function updateFood(id_food: number, id_user: number, input: FoodInput): Promise<Food | null> {
  const result = await pool.query<Food>(
    `UPDATE foods SET name = $3, serving_size = $4, serving_unit = $5, servings_per_pack = $6, calories = $7,
       protein_g = $8, fat_g = $9, saturated_fat_g = $10, carbs_g = $11, sugars_g = $12, sodium_mg = $13,
       monounsaturated_fat_g = $14, polyunsaturated_fat_g = $15, trans_fat_g = $16, cholesterol_mg = $17, fiber_g = $18,
       sugar_alcohols_g = $19
     WHERE id_food = $1 AND user_id = $2
     RETURNING ${COLUMNS}`,
    [
      id_food,
      id_user,
      input.name,
      input.serving_size,
      input.serving_unit,
      input.servings_per_pack,
      input.calories,
      input.protein_g,
      input.fat_g,
      input.saturated_fat_g,
      input.carbs_g,
      input.sugars_g,
      input.sodium_mg,
      input.monounsaturated_fat_g,
      input.polyunsaturated_fat_g,
      input.trans_fat_g,
      input.cholesterol_mg,
      input.fiber_g,
      input.sugar_alcohols_g,
    ],
  );
  return result.rows.at(0) ?? null;
}

// Los registros de comidas ya hechos se conservan: su food_id pasa a NULL
async function deleteFood(id_food: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM foods WHERE id_food = $1 AND user_id = $2", [id_food, id_user]);
  return (result.rowCount ?? 0) > 0;
}

// Todas las consultas de la foto pasan por foods.user_id: la foto de un alimento ajeno es como si no existiera
async function getFoodImage(id_food: number, id_user: number): Promise<ImageUpload | null> {
  const result = await pool.query<ImageUpload>(
    `SELECT i.content_type, i.data FROM food_images i JOIN foods f ON f.id_food = i.food_id
     WHERE i.food_id = $1 AND f.user_id = $2`,
    [id_food, id_user],
  );
  return result.rows.at(0) ?? null;
}

// Sube o reemplaza. Los casts son necesarios porque Postgres no deduce el tipo de un parámetro dentro de un SELECT
async function saveFoodImage(id_food: number, id_user: number, image: ImageUpload): Promise<boolean> {
  const result = await pool.query(
    `INSERT INTO food_images (food_id, content_type, data)
     SELECT id_food, $3::varchar, $4::bytea FROM foods WHERE id_food = $1 AND user_id = $2
     ON CONFLICT (food_id) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data`,
    [id_food, id_user, image.content_type, image.data],
  );
  return (result.rowCount ?? 0) > 0;
}

async function deleteFoodImage(id_food: number, id_user: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM food_images USING foods
     WHERE food_images.food_id = foods.id_food AND foods.id_food = $1 AND foods.user_id = $2`,
    [id_food, id_user],
  );
  return (result.rowCount ?? 0) > 0;
}

export default { createFood, listFoods, updateFood, deleteFood, getFoodImage, saveFoodImage, deleteFoodImage };
