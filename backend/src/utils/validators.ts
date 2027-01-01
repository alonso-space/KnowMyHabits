import { HttpError } from "./httpError.ts";
import { ACTIVITY_FACTORS, GOAL_RATES, MIN_GOAL_BMI, ageOn, calcBmi } from "./bodyMetrics.ts";
import type { ActivityLevel, Sex } from "./bodyMetrics.ts";
import { dayNumber } from "./streakStatus.ts";

export const USERNAME_MAX_LENGTH = 100;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NOTES_MAX_LENGTH = 200;
export const MAX_DURATION_MINUTES = 1440;

export type WorkoutInput = {
  workout_date: string;
  duration_minutes: number;
  notes: string;
  intensity: "Nada" | "Ligero" | "Moderado" | "Pesado";
  exercise_types: ("Aeróbico" | "Fuerza" | "Flexibilidad" | "Equilibrio")[];
};

export type StreakInput = {
  name: string;
  description: string;
  goal: string;
  flame_color: string;
};

export type SleepLogInput = {
  sleep_date: string;
  bedtime: string;
  wake_time: string;
};

// Devuelve el usuario limpio, o null si no es válido
export function parseUsername(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const username = value.trim();
  if (username === "" || username.length > USERNAME_MAX_LENGTH) return null;
  return username;
}

// La contraseña no se recorta: los espacios pueden ser parte de ella
export function isValidPassword(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= PASSWORD_MIN_LENGTH &&
    value.length <= PASSWORD_MAX_LENGTH
  );
}

// Id numérico de hasta 9 dígitos (cabe en un INTEGER de Postgres)
export function parseId(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value)) return null;
  return Number(value);
}

export type AssignableRole = "admin" | "member";

export type RoleInput = {
  role: AssignableRole;
  trusted: boolean;
};

// Solo hay un owner y no se asigna nunca: el panel elige entre admin y member. trusted solo tiene sentido en admins
export function parseRoleInput(body: unknown): RoleInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { role, trusted = false } = body as Record<string, unknown>;
  if (role !== "admin" && role !== "member") {
    throw new HttpError(400, "role debe ser admin o member.");
  }
  if (typeof trusted !== "boolean") {
    throw new HttpError(400, "trusted debe ser true o false.");
  }
  return { role, trusted: role === "admin" && trusted };
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value < "1900-01-01") return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Date corrige 2026-02-31 a marzo; comparar de vuelta detecta esas fechas
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

// Lanza un HttpError 400 si algún campo es inválido; los campos extra se ignoran
export function parseWorkoutInput(body: unknown): WorkoutInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { workout_date, duration_minutes, notes = "", intensity, exercise_types = [] } = body as Record<string, unknown>;
  if (!isValidDate(workout_date)) {
    throw new HttpError(400, "workout_date inválida: usa el formato AAAA-MM-DD.");
  }
  if (!isIntegerInRange(duration_minutes, 1, MAX_DURATION_MINUTES)) {
    throw new HttpError(400, `duration_minutes debe ser un entero entre 1 y ${MAX_DURATION_MINUTES}.`);
  }
  const legacyIntensity = typeof intensity === "number" ? ({ 1: "Nada", 2: "Ligero", 3: "Moderado", 4: "Pesado", 5: "Pesado" } as const)[intensity as 1 | 2 | 3 | 4 | 5] : undefined;
  const normalizedIntensity = legacyIntensity ?? intensity;
  const intensities = ["Nada", "Ligero", "Moderado", "Pesado"];
  if (typeof normalizedIntensity !== "string" || !intensities.includes(normalizedIntensity)) {
    throw new HttpError(400, "intensity debe ser Nada, Ligero, Moderado o Pesado.");
  }
  // Cardio y Resistencia se fusionaron con Aeróbico y Fuerza; los archivos exportados antes todavía los traen
  const legacyTypes = new Map([["Cardio", "Aeróbico"], ["Resistencia", "Fuerza"]]);
  const allowedTypes = ["Aeróbico", "Fuerza", "Flexibilidad", "Equilibrio"];
  const typesList: unknown[] = Array.isArray(exercise_types) ? exercise_types : [];
  const normalizedTypes = [...new Set(typesList.map((type) => legacyTypes.get(type as string) ?? type))];
  if (!Array.isArray(exercise_types) || exercise_types.length > allowedTypes.length + legacyTypes.size ||
      new Set(exercise_types).size !== exercise_types.length || normalizedTypes.some((type) => !allowedTypes.includes(type as string))) {
    throw new HttpError(400, "exercise_types contiene tipos inválidos o repetidos.");
  }
  if (typeof notes !== "string" || notes.trim().length > NOTES_MAX_LENGTH) {
    throw new HttpError(400, `notes debe ser texto de hasta ${NOTES_MAX_LENGTH} caracteres.`);
  }
  return { workout_date, duration_minutes, notes: notes.trim(), intensity: normalizedIntensity as WorkoutInput["intensity"], exercise_types: normalizedTypes as WorkoutInput["exercise_types"] };
}

function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Lanza un HttpError 400 si algún campo es inválido; los campos extra se ignoran
export function parseSleepLogInput(body: unknown): SleepLogInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { sleep_date, bedtime, wake_time } = body as Record<string, unknown>;
  if (!isValidDate(sleep_date)) {
    throw new HttpError(400, "sleep_date inválida: usa el formato AAAA-MM-DD.");
  }
  if (!isValidTime(bedtime) || !isValidTime(wake_time)) {
    throw new HttpError(400, "bedtime y wake_time deben tener el formato HH:MM.");
  }
  if (bedtime === wake_time) {
    throw new HttpError(400, "bedtime y wake_time no pueden ser iguales.");
  }
  return { sleep_date, bedtime, wake_time };
}

// Fecha de inicio (inclusive) del rango de estadísticas, enviada en ?from=AAAA-MM-DD
export function parseFromDate(value: unknown): string {
  if (!isValidDate(value)) {
    throw new HttpError(400, "from inválida: usa el formato AAAA-MM-DD.");
  }
  return value;
}

// El servidor no conoce el día local del usuario, así que lo envía el cliente; se acepta ±1 día
// respecto al del servidor (por la zona horaria) para que no se pueda registrar fechas lejanas
export function parseClientToday(value: unknown): string {
  if (!isValidDate(value)) {
    throw new HttpError(400, "today inválida: usa el formato AAAA-MM-DD.");
  }
  const serverToday = new Date().toISOString().slice(0, 10);
  if (Math.abs(dayNumber(value) - dayNumber(serverToday)) > 1) {
    throw new HttpError(400, "today no coincide con la fecha del servidor.");
  }
  return value;
}

export function parseText(value: unknown, field: string, max: number, required: boolean): string {
  const text = typeof value === "string" ? value.trim() : value === undefined ? "" : null;
  if (text === null || text.length > max || (required && text.length === 0)) {
    throw new HttpError(400, `${field} debe ser texto${required ? " no vacío" : ""} de hasta ${max} caracteres.`);
  }
  return text;
}

export function parseStreakInput(body: unknown): StreakInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { name, description, goal, flame_color } = body as Record<string, unknown>;
  if (typeof flame_color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(flame_color)) {
    throw new HttpError(400, "flame_color debe tener el formato #RRGGBB.");
  }
  return {
    name: parseText(name, "name", 60, true),
    description: parseText(description, "description", 200, false),
    goal: parseText(goal, "goal", 100, false),
    flame_color: flame_color.toLowerCase(),
  };
}

export type FoodInput = {
  name: string;
  serving_size: number;
  serving_unit: "g" | "ml";
  servings_per_pack: number | null;
  calories: number;
  protein_g: number;
  fat_g: number;
  saturated_fat_g: number;
  carbs_g: number;
  sugars_g: number;
  sodium_mg: number;
  // Opcionales: null es «no declarado» en la etiqueta
  monounsaturated_fat_g: number | null;
  polyunsaturated_fat_g: number | null;
  trans_fat_g: number | null;
  cholesterol_mg: number | null;
  fiber_g: number | null;
  sugar_alcohols_g: number | null;
};

// Con food_id el servidor calcula calorías y proteína; sin él, el usuario las ingresa a mano
export type MealItemInput =
  | { food_id: number; servings: number }
  | { name: string; calories: number; protein_g: number };

export type MealInput = { meal_date: string; name: string; items: MealItemInput[] };

export const MAX_MEAL_ITEMS = 30;

// Un nutriente que no viene en el cuerpo vale 0
function parseAmount(value: unknown, field: string, max: number): number {
  if (value === undefined) return 0;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max) {
    throw new HttpError(400, `${field} debe ser un número entre 0 y ${max}.`);
  }
  return value;
}

// A diferencia de parseAmount, un valor ausente o null queda en null (no declarado) y no en 0
function parseOptionalAmount(value: unknown, field: string, max: number): number | null {
  if (value === undefined || value === null) return null;
  return parseAmount(value, field, max);
}

export function parseFoodInput(body: unknown): FoodInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const {
    name, serving_size, serving_unit, servings_per_pack = null, calories, protein_g, fat_g, saturated_fat_g, carbs_g, sugars_g, sodium_mg,
    monounsaturated_fat_g, polyunsaturated_fat_g, trans_fat_g, cholesterol_mg, fiber_g, sugar_alcohols_g,
  } = body as Record<string, unknown>;
  if (typeof serving_size !== "number" || !(serving_size > 0 && serving_size <= 10000)) {
    throw new HttpError(400, "serving_size debe ser un número entre 0 y 10000.");
  }
  if (serving_unit !== "g" && serving_unit !== "ml") {
    throw new HttpError(400, "serving_unit debe ser g o ml.");
  }
  if (servings_per_pack !== null && (typeof servings_per_pack !== "number" || !(servings_per_pack > 0 && servings_per_pack <= 1000))) {
    throw new HttpError(400, "servings_per_pack debe ser nulo o un número entre 0 y 1000.");
  }
  if (!isIntegerInRange(calories, 0, 5000)) {
    throw new HttpError(400, "calories debe ser un entero entre 0 y 5000.");
  }
  return {
    name: parseText(name, "name", 100, true),
    serving_size,
    serving_unit,
    servings_per_pack,
    calories,
    protein_g: parseAmount(protein_g, "protein_g", 1000),
    fat_g: parseAmount(fat_g, "fat_g", 1000),
    saturated_fat_g: parseAmount(saturated_fat_g, "saturated_fat_g", 1000),
    carbs_g: parseAmount(carbs_g, "carbs_g", 1000),
    sugars_g: parseAmount(sugars_g, "sugars_g", 1000),
    sodium_mg: parseAmount(sodium_mg, "sodium_mg", 100000),
    monounsaturated_fat_g: parseOptionalAmount(monounsaturated_fat_g, "monounsaturated_fat_g", 1000),
    polyunsaturated_fat_g: parseOptionalAmount(polyunsaturated_fat_g, "polyunsaturated_fat_g", 1000),
    trans_fat_g: parseOptionalAmount(trans_fat_g, "trans_fat_g", 1000),
    cholesterol_mg: parseOptionalAmount(cholesterol_mg, "cholesterol_mg", 10000),
    fiber_g: parseOptionalAmount(fiber_g, "fiber_g", 1000),
    sugar_alcohols_g: parseOptionalAmount(sugar_alcohols_g, "sugar_alcohols_g", 1000),
  };
}

// Porciones de un alimento del catálogo; el servidor calcula calorías y proteína a partir de ellas
function parseFoodServing(food_id: unknown, servings: unknown): { food_id: number; servings: number } {
  if (!isIntegerInRange(food_id, 1, 999999999)) {
    throw new HttpError(400, "food_id inválido.");
  }
  // La columna guarda 2 decimales; redondear aquí hace que lo validado sea lo guardado
  const rounded = typeof servings === "number" ? Math.round(servings * 100) / 100 : NaN;
  if (!(rounded >= 0.01 && rounded <= 100)) {
    throw new HttpError(400, "servings debe ser un número entre 0.01 y 100.");
  }
  return { food_id, servings: rounded };
}

function parseMealItem(item: unknown): MealItemInput {
  if (typeof item !== "object" || item === null || Array.isArray(item)) {
    throw new HttpError(400, "Cada alimento de items debe ser un objeto JSON.");
  }
  const { food_id, servings, name, calories, protein_g } = item as Record<string, unknown>;
  if (food_id !== undefined) return parseFoodServing(food_id, servings);
  if (!isIntegerInRange(calories, 0, 20000)) {
    throw new HttpError(400, "calories debe ser un entero entre 0 y 20000.");
  }
  return { name: parseText(name, "name", 100, true), calories, protein_g: parseAmount(protein_g, "protein_g", 1000) };
}

export function parseMealInput(body: unknown): MealInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { meal_date, name, items } = body as Record<string, unknown>;
  if (!isValidDate(meal_date)) {
    throw new HttpError(400, "meal_date inválida: usa el formato AAAA-MM-DD.");
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_MEAL_ITEMS) {
    throw new HttpError(400, `items debe ser una lista de 1 a ${MAX_MEAL_ITEMS} alimentos.`);
  }
  return { meal_date, name: parseText(name, "name", 60, true), items: items.map(parseMealItem) };
}

// Día a consultar, enviado en ?date=AAAA-MM-DD
export function parseDayQuery(value: unknown): string {
  if (!isValidDate(value)) {
    throw new HttpError(400, "date inválida: usa el formato AAAA-MM-DD.");
  }
  return value;
}

export type BodyProfileInput = { height_cm: number; birth_date: string; sex: Sex; activity_level: ActivityLevel };

export type BodyGoalInput = { target_weight_kg: number; weekly_rate_kg: number };

export type WeightLogInput = { weigh_date: string; weight_kg: number };

// El servidor no conoce el día local del usuario: se acepta hasta un día adelante por la zona horaria
function isNotFuture(date: string): boolean {
  return dayNumber(date) <= dayNumber(new Date().toISOString().slice(0, 10)) + 1;
}

export function parseBodyProfileInput(body: unknown): BodyProfileInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { height_cm, birth_date, sex, activity_level } = body as Record<string, unknown>;
  if (!isIntegerInRange(height_cm, 100, 250)) {
    throw new HttpError(400, "height_cm debe ser un entero entre 100 y 250.");
  }
  if (!isValidDate(birth_date) || !isNotFuture(birth_date)) {
    throw new HttpError(400, "birth_date inválida: usa el formato AAAA-MM-DD y una fecha que ya pasó.");
  }
  if (sex !== "male" && sex !== "female") {
    throw new HttpError(400, "sex debe ser male o female.");
  }
  if (typeof activity_level !== "string" || !Object.hasOwn(ACTIVITY_FACTORS, activity_level)) {
    throw new HttpError(400, "activity_level debe ser sedentary, light, moderate o intense.");
  }
  return { height_cm, birth_date, sex, activity_level: activity_level as ActivityLevel };
}

export function parseBodyGoalInput(body: unknown): BodyGoalInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { target_weight_kg, weekly_rate_kg } = body as Record<string, unknown>;
  const rounded = typeof target_weight_kg === "number" ? Math.round(target_weight_kg * 10) / 10 : NaN;
  if (!(rounded >= 20 && rounded <= 400)) {
    throw new HttpError(400, "target_weight_kg debe ser un número entre 20 y 400.");
  }
  if (typeof weekly_rate_kg !== "number" || !(GOAL_RATES as readonly number[]).includes(weekly_rate_kg)) {
    throw new HttpError(400, `weekly_rate_kg debe ser ${GOAL_RATES.join(" o ")}.`);
  }
  return { target_weight_kg: rounded, weekly_rate_kg };
}

// Un objetivo solo tiene sentido para un adulto y sin bajar del rango normal de IMC
export function assertGoalAllowed(goal: BodyGoalInput, profile: { height_cm: number; birth_date: string }): void {
  if (ageOn(profile.birth_date, new Date().toISOString().slice(0, 10)) < 18) {
    throw new HttpError(400, "Los objetivos de peso solo están disponibles para mayores de 18 años.");
  }
  const bmi = calcBmi(goal.target_weight_kg, profile.height_cm);
  if (bmi < MIN_GOAL_BMI) {
    throw new HttpError(400, `Ese peso objetivo equivale a un IMC de ${bmi}, bajo el rango normal (desde ${String(MIN_GOAL_BMI).replace(".", ",")}). Elige un peso mayor.`);
  }
}

export function parseWeightLogInput(body: unknown): WeightLogInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { weigh_date, weight_kg } = body as Record<string, unknown>;
  if (!isValidDate(weigh_date) || !isNotFuture(weigh_date)) {
    throw new HttpError(400, "weigh_date inválida: usa el formato AAAA-MM-DD y una fecha que no sea futura.");
  }
  // La columna guarda 1 decimal; redondear aquí hace que lo validado sea lo guardado
  const rounded = typeof weight_kg === "number" ? Math.round(weight_kg * 10) / 10 : NaN;
  if (!(rounded >= 20 && rounded <= 400)) {
    throw new HttpError(400, "weight_kg debe ser un número entre 20 y 400.");
  }
  return { weigh_date, weight_kg: rounded };
}

export type PresetInput = { name: string; items: { food_id: number; servings: number }[] };

// Un preset solo lleva alimentos del catálogo: un ingreso manual no tiene un alimento al que volver
export function parsePresetInput(body: unknown): PresetInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { name, items } = body as Record<string, unknown>;
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_MEAL_ITEMS) {
    throw new HttpError(400, `items debe ser una lista de 1 a ${MAX_MEAL_ITEMS} alimentos.`);
  }
  const parsed = items.map((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new HttpError(400, "Cada alimento de items debe ser un objeto JSON.");
    }
    return parseFoodServing((item as Record<string, unknown>).food_id, (item as Record<string, unknown>).servings);
  });
  return { name: parseText(name, "name", 60, true), items: parsed };
}

// Día en que se registra el preset
export function parsePresetApplyInput(body: unknown): string {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  const { meal_date } = body as Record<string, unknown>;
  if (!isValidDate(meal_date)) {
    throw new HttpError(400, "meal_date inválida: usa el formato AAAA-MM-DD.");
  }
  return meal_date;
}
