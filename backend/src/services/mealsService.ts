import type { PoolClient } from "pg";
import pool from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import { NUTRIENT_COLUMNS, NUTRIENT_KEYS, NUTRIENT_SELECT } from "../utils/nutrients.ts";
import type { NutrientValues } from "../utils/nutrients.ts";
import type { MealInput } from "../utils/validators.ts";

export type MealEntry = {
  id_meal_entry: number;
  food_id: number | null;
  name: string;
  servings: number;
  calories: number;
  protein_g: number;
} & NutrientValues;

export type Meal = {
  id_meal: number;
  meal_date: string;
  name: string;
  entries: MealEntry[];
};

// Constante fija, sin datos del usuario; el ::float8 convierte el NUMERIC (texto en pg) a número
const COLUMNS = `id_meal_entry, food_id, name, servings::float8 AS servings, calories, protein_g::float8 AS protein_g, ${NUTRIENT_SELECT}`;
const SCALED_NUTRIENTS = NUTRIENT_KEYS.map((key) => `round(${key} * $4::numeric, 1)`).join(", ");

// Las entradas con alimento copian nombre y valores actuales del catálogo, filtrando por user_id:
// si algún alimento no es del usuario se lanza 404 y la transacción se deshace
async function insertEntries(client: PoolClient, id_meal: number, id_user: number, input: MealInput): Promise<MealEntry[]> {
  const entries: MealEntry[] = [];
  for (const item of input.items) {
    const result = "food_id" in item
      ? await client.query<MealEntry>(
        `INSERT INTO meal_entries (meal_id, user_id, food_id, meal_date, name, servings, calories, protein_g, ${NUTRIENT_COLUMNS})
         SELECT $1, user_id, id_food, $3::date, name, $4::numeric,
                round(calories * $4::numeric)::int, round(protein_g * $4::numeric, 1), ${SCALED_NUTRIENTS}
         FROM foods WHERE id_food = $2 AND user_id = $5
         RETURNING ${COLUMNS}`,
        [id_meal, item.food_id, input.meal_date, item.servings, id_user],
      )
      : await client.query<MealEntry>(
        `INSERT INTO meal_entries (meal_id, user_id, meal_date, name, calories, protein_g)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${COLUMNS}`,
        [id_meal, id_user, input.meal_date, item.name, item.calories, item.protein_g],
      );
    if (result.rows.length === 0) throw new HttpError(404, "Alimento no encontrado.");
    entries.push(result.rows[0]);
  }
  return entries;
}

// Crea la comida y todas sus entradas en una transacción: o se guarda todo o nada
async function createMeal(id_user: number, input: MealInput): Promise<Meal> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = await client.query<{ id_meal: number }>(
      "INSERT INTO meals (user_id, meal_date, name) VALUES ($1, $2, $3) RETURNING id_meal",
      [id_user, input.meal_date, input.name],
    );
    const id_meal = created.rows[0].id_meal;
    const entries = await insertEntries(client, id_meal, id_user, input);
    await client.query("COMMIT");
    return { id_meal, meal_date: input.meal_date, name: input.name, entries };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Reemplaza todas las entradas; devuelve null si la comida no existe o no es del usuario
async function updateMeal(id_meal: number, id_user: number, input: MealInput): Promise<Meal | null> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      "UPDATE meals SET meal_date = $3, name = $4 WHERE id_meal = $1 AND user_id = $2",
      [id_meal, id_user, input.meal_date, input.name],
    );
    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query("DELETE FROM meal_entries WHERE meal_id = $1", [id_meal]);
    const entries = await insertEntries(client, id_meal, id_user, input);
    await client.query("COMMIT");
    return { id_meal, meal_date: input.meal_date, name: input.name, entries };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function listMeals(id_user: number, date: string): Promise<Meal[]> {
  const meals = await pool.query<Omit<Meal, "entries">>(
    "SELECT id_meal, meal_date, name FROM meals WHERE user_id = $1 AND meal_date = $2 ORDER BY id_meal",
    [id_user, date],
  );
  const entries = await pool.query<MealEntry & { meal_id: number }>(
    `SELECT meal_id, ${COLUMNS} FROM meal_entries WHERE user_id = $1 AND meal_date = $2 ORDER BY id_meal_entry`,
    [id_user, date],
  );
  return meals.rows.map((meal) => ({
    ...meal,
    entries: entries.rows.filter((entry) => entry.meal_id === meal.id_meal).map(({ meal_id, ...entry }) => entry),
  }));
}

// Borra la comida y, en cascada, sus entradas
async function deleteMeal(id_meal: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM meals WHERE id_meal = $1 AND user_id = $2", [id_meal, id_user]);
  return (result.rowCount ?? 0) > 0;
}

export type MealStats = { days: { meal_date: string; calories: number; protein_g: number }[] };

async function getMealStats(id_user: number, from: string): Promise<MealStats> {
  const days = await pool.query<MealStats["days"][number]>(
    `SELECT meal_date, sum(calories)::int AS calories, sum(protein_g)::float8 AS protein_g
     FROM meal_entries WHERE user_id = $1 AND meal_date >= $2
     GROUP BY meal_date ORDER BY meal_date`,
    [id_user, from],
  );
  return { days: days.rows };
}

export default { createMeal, updateMeal, listMeals, deleteMeal, getMealStats };
