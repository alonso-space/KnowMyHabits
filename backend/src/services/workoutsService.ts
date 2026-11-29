import pool, { isUniqueViolation } from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import type { WorkoutInput } from "../utils/validators.ts";

export type Workout = WorkoutInput & { id_workout: number };

// Constante fija, sin datos del usuario; evita repetir la lista en cada consulta
const COLUMNS = "id_workout, workout_date, duration_minutes, notes, intensity";

// Una segunda sesión el mismo día rompe UNIQUE (user_id, workout_date)
function toWorkoutError(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    return new HttpError(409, "Ya registraste un entrenamiento en esa fecha.");
  }
  return error;
}

async function createWorkout(id_user: number, input: WorkoutInput): Promise<Workout> {
  try {
    const result = await pool.query<Workout>(
      `INSERT INTO workouts (user_id, workout_date, duration_minutes, notes, intensity)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLUMNS}`,
      [id_user, input.workout_date, input.duration_minutes, input.notes, input.intensity],
    );
    return result.rows[0];
  } catch (error) {
    throw toWorkoutError(error);
  }
}

async function listWorkouts(id_user: number): Promise<Workout[]> {
  const result = await pool.query<Workout>(
    `SELECT ${COLUMNS} FROM workouts WHERE user_id = $1 ORDER BY workout_date DESC`,
    [id_user],
  );
  return result.rows;
}

// Todas las consultas filtran por user_id: un usuario nunca ve ni toca los entrenamientos de otro
async function getWorkout(id_workout: number, id_user: number): Promise<Workout | null> {
  const result = await pool.query<Workout>(
    `SELECT ${COLUMNS} FROM workouts WHERE id_workout = $1 AND user_id = $2`,
    [id_workout, id_user],
  );
  return result.rows.at(0) ?? null;
}

async function updateWorkout(
  id_workout: number,
  id_user: number,
  input: WorkoutInput,
): Promise<Workout | null> {
  try {
    const result = await pool.query<Workout>(
      `UPDATE workouts
       SET workout_date = $1, duration_minutes = $2, notes = $3, intensity = $4
       WHERE id_workout = $5 AND user_id = $6
       RETURNING ${COLUMNS}`,
      [input.workout_date, input.duration_minutes, input.notes, input.intensity, id_workout, id_user],
    );
    return result.rows.at(0) ?? null;
  } catch (error) {
    throw toWorkoutError(error);
  }
}

async function deleteWorkout(id_workout: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM workouts WHERE id_workout = $1 AND user_id = $2", [
    id_workout,
    id_user,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export default { createWorkout, listWorkouts, getWorkout, updateWorkout, deleteWorkout };
