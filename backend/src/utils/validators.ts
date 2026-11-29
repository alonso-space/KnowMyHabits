import { HttpError } from "./httpError.ts";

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
