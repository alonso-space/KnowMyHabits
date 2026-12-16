import { HttpError } from "./httpError.ts";
import { parseImageBody } from "./images.ts";
import { NUTRIENT_KEYS } from "./nutrients.ts";
import type { NutrientValues } from "./nutrients.ts";
import type { ImageUpload } from "./images.ts";
import {
  assertGoalAllowed,
  parseBodyGoalInput,
  parseBodyProfileInput,
  parseFoodInput,
  parsePresetApplyInput,
  parseSleepLogInput,
  parseStreakInput,
  parseWeightLogInput,
  parseWorkoutInput,
} from "./validators.ts";
import type { BodyProfileInput, FoodInput, SleepLogInput, StreakInput, WeightLogInput, WorkoutInput } from "./validators.ts";

export const FORMAT_VERSION = 1;
const MAX_ROWS = 50_000;

// old_id es el id que traía el archivo: solo sirve para reconectar las filas entre sí
export type ImportData = {
  bio: string | null;
  workouts: WorkoutInput[];
  sleep_logs: SleepLogInput[];
  streaks: (StreakInput & { old_id: number; extinguished_on: string | null })[];
  streak_checkins: { streak_id: number; checkin_date: string }[];
  foods: (FoodInput & { old_id: number })[];
  food_images: (ImageUpload & { food_id: number })[];
  meals: { old_id: number; meal_date: string; name: string }[];
  meal_entries: ({ meal_id: number; food_id: number | null; meal_date: string; name: string; servings: number; calories: number; protein_g: number } & NutrientValues)[];
  body_profile: (BodyProfileInput & { goal_weight_kg: number | null; goal_rate_kg_week: number | null }) | null;
  weight_logs: WeightLogInput[];
  meal_presets: { old_id: number; name: string }[];
  meal_preset_items: { preset_id: number; food_id: number; servings: number }[];
};

type Row = Record<string, unknown>;

function invalid(detail: string): never {
  throw new HttpError(400, `El archivo no es válido: ${detail}`);
}

function toObject(value: unknown, field: string): Row {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(`${field} debe ser un objeto.`);
  return value as Row;
}

// Valida cada fila de una lista e indica cuál falló
function parseList<T>(file: Row, field: string, parse: (row: Row) => T): T[] {
  const list = file[field];
  if (!Array.isArray(list) || list.length > MAX_ROWS) invalid(`${field} debe ser una lista de hasta ${MAX_ROWS} filas.`);
  return list.map((item, index) => {
    const label = `${field}[${index}]`;
    try {
      return parse(toObject(item, label));
    } catch (error) {
      if (error instanceof HttpError && !error.message.startsWith("El archivo")) invalid(`${label}: ${error.message}`);
      throw error;
    }
  });
}

function toId(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) invalid("hay un id incorrecto.");
  return value;
}

function toNumber(value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !(value >= min && value <= max)) invalid(`un número está fuera del rango ${min} a ${max}.`);
  return value;
}

function toName(value: unknown, max: number): string {
  if (typeof value !== "string" || value.trim() === "" || value.length > max) invalid(`un nombre está vacío o supera ${max} caracteres.`);
  return value;
}

// Los archivos anteriores a este dato no traen nutrientes: quedan como «sin dato»
function parseNutrients(row: Row): NutrientValues {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, row[key] === undefined || row[key] === null ? null : toNumber(row[key], 0, 99_999_999)])) as NutrientValues;
}

const toDate = (value: unknown): string => parsePresetApplyInput({ meal_date: value });

// La base entrega las horas como HH:MM:SS y la validación espera HH:MM
const toShortTime = (value: unknown): unknown => (typeof value === "string" ? value.slice(0, 5) : value);

// Cada referencia debe apuntar a una fila del mismo archivo, nunca a datos que ya estén en la base
function checkReferences(ids: number[], references: number[], field: string): void {
  const known = new Set(ids);
  if (known.size !== ids.length) invalid(`hay ids repetidos (${field}).`);
  if (references.some((id) => !known.has(id))) invalid(`${field} apunta a una fila que no existe.`);
}

// Los archivos anteriores al objetivo de peso no traen esos campos
function parseBodyProfile(value: unknown): NonNullable<ImportData["body_profile"]> {
  const row = toObject(value, "body_profile");
  try {
    const profile = parseBodyProfileInput(row);
    if ((row.goal_weight_kg ?? null) === null && (row.goal_rate_kg_week ?? null) === null) {
      return { ...profile, goal_weight_kg: null, goal_rate_kg_week: null };
    }
    const goal = parseBodyGoalInput({ target_weight_kg: row.goal_weight_kg, weekly_rate_kg: row.goal_rate_kg_week });
    assertGoalAllowed(goal, profile);
    return { ...profile, goal_weight_kg: goal.target_weight_kg, goal_rate_kg_week: goal.weekly_rate_kg };
  } catch (error) {
    if (error instanceof HttpError) invalid(`body_profile: ${error.message}`);
    throw error;
  }
}

// Del archivo solo se toman datos de hábitos: el usuario, el rol y la contraseña nunca se leen
export function parseImportData(value: unknown): ImportData {
  const file = toObject(value, "el contenido");
  // Los archivos exportados antes de tener versión usan el formato 1
  if (file.format_version !== undefined && file.format_version !== FORMAT_VERSION) {
    invalid("es de una versión de KnowMyHabits que esta instalación no reconoce.");
  }
  const bio = (file.user as Row | null | undefined)?.bio;
  const data: ImportData = {
    bio: typeof bio === "string" && bio.length <= 2000 ? bio : null,
    workouts: parseList(file, "workouts", parseWorkoutInput),
    sleep_logs: parseList(file, "sleep_logs", (row) => parseSleepLogInput({ ...row, bedtime: toShortTime(row.bedtime), wake_time: toShortTime(row.wake_time) })),
    streaks: parseList(file, "streaks", (row) => ({
      ...parseStreakInput(row),
      old_id: toId(row.id_streak),
      extinguished_on: row.extinguished_on === null ? null : toDate(row.extinguished_on),
    })),
    streak_checkins: parseList(file, "streak_checkins", (row) => ({ streak_id: toId(row.streak_id), checkin_date: toDate(row.checkin_date) })),
    foods: parseList(file, "foods", (row) => ({ ...parseFoodInput(row), old_id: toId(row.id_food) })),
    food_images: parseList(file, "food_images", (row) => {
      if (typeof row.data_base64 !== "string") invalid("una foto no tiene datos.");
      return { ...parseImageBody(Buffer.from(row.data_base64, "base64")), food_id: toId(row.food_id) };
    }),
    meals: parseList(file, "meals", (row) => ({ old_id: toId(row.id_meal), meal_date: toDate(row.meal_date), name: toName(row.name, 60) })),
    meal_entries: parseList(file, "meal_entries", (row) => ({
      meal_id: toId(row.meal_id),
      food_id: row.food_id === null ? null : toId(row.food_id),
      meal_date: toDate(row.meal_date),
      name: toName(row.name, 100),
      servings: toNumber(row.servings, 0.01, 999.99),
      calories: Math.round(toNumber(row.calories, 0, 100_000)),
      protein_g: toNumber(row.protein_g, 0, 99_999),
      ...parseNutrients(row),
    })),
    body_profile: file.body_profile === null ? null : parseBodyProfile(file.body_profile),
    weight_logs: parseList(file, "weight_logs", parseWeightLogInput),
    meal_presets: parseList(file, "meal_presets", (row) => ({ old_id: toId(row.id_meal_preset), name: toName(row.name, 60) })),
    meal_preset_items: parseList(file, "meal_preset_items", (row) => ({
      preset_id: toId(row.preset_id),
      food_id: toId(row.food_id),
      servings: toNumber(row.servings, 0.01, 100),
    })),
  };
  const foodIds = data.foods.map((food) => food.old_id);
  checkReferences(data.streaks.map((streak) => streak.old_id), data.streak_checkins.map((row) => row.streak_id), "streak_checkins");
  checkReferences(foodIds, data.food_images.map((row) => row.food_id), "food_images");
  checkReferences(data.meals.map((meal) => meal.old_id), data.meal_entries.map((row) => row.meal_id), "meal_entries");
  checkReferences(foodIds, data.meal_entries.flatMap((row) => (row.food_id === null ? [] : [row.food_id])), "meal_entries");
  checkReferences(data.meal_presets.map((preset) => preset.old_id), data.meal_preset_items.map((row) => row.preset_id), "meal_preset_items");
  checkReferences(foodIds, data.meal_preset_items.map((row) => row.food_id), "meal_preset_items");
  return data;
}
