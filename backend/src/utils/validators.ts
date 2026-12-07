import { HttpError } from "./httpError.ts";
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
  intensity: number;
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

function isValidDate(value: unknown): value is string {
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
  const { workout_date, duration_minutes, notes = "", intensity } = body as Record<string, unknown>;
  if (!isValidDate(workout_date)) {
    throw new HttpError(400, "workout_date inválida: usa el formato AAAA-MM-DD.");
  }
  if (!isIntegerInRange(duration_minutes, 1, MAX_DURATION_MINUTES)) {
    throw new HttpError(400, `duration_minutes debe ser un entero entre 1 y ${MAX_DURATION_MINUTES}.`);
  }
  if (!isIntegerInRange(intensity, 1, 5)) {
    throw new HttpError(400, "intensity debe ser un entero entre 1 y 5.");
  }
  if (typeof notes !== "string" || notes.trim().length > NOTES_MAX_LENGTH) {
    throw new HttpError(400, `notes debe ser texto de hasta ${NOTES_MAX_LENGTH} caracteres.`);
  }
  return { workout_date, duration_minutes, notes: notes.trim(), intensity };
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

function parseText(value: unknown, field: string, max: number, required: boolean): string {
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
