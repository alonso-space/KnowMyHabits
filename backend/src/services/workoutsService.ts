import pool from "../database/pool.ts";
import type { WorkoutInput } from "../utils/validators.ts";

export type Workout = WorkoutInput & { id_workout: number };

// Constante fija, sin datos del usuario; evita repetir la lista en cada consulta
const COLUMNS = "id_workout, workout_date, duration_minutes, notes, intensity, exercise_types";

async function createWorkout(id_user: number, input: WorkoutInput): Promise<Workout> {
  const result = await pool.query<Workout>(
    `INSERT INTO workouts (user_id, workout_date, duration_minutes, notes, intensity, exercise_types)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNS}`,
    [id_user, input.workout_date, input.duration_minutes, input.notes, input.intensity, input.exercise_types],
  );
  return result.rows[0];
}

async function listWorkouts(id_user: number): Promise<Workout[]> {
  const result = await pool.query<Workout>(
    `SELECT ${COLUMNS} FROM workouts WHERE user_id = $1 ORDER BY workout_date DESC, id_workout DESC`,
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
  const result = await pool.query<Workout>(
    `UPDATE workouts
     SET workout_date = $1, duration_minutes = $2, notes = $3, intensity = $4, exercise_types = $5
     WHERE id_workout = $6 AND user_id = $7
     RETURNING ${COLUMNS}`,
    [input.workout_date, input.duration_minutes, input.notes, input.intensity, input.exercise_types, id_workout, id_user],
  );
  return result.rows.at(0) ?? null;
}

async function deleteWorkout(id_workout: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM workouts WHERE id_workout = $1 AND user_id = $2", [
    id_workout,
    id_user,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export type WorkoutStats = {
  sessions: number;
  active_days: number;
  total_minutes: number;
  avg_minutes_per_session: number | null;
  days: { workout_date: string; total_minutes: number }[];
  // exercise_type null son las sesiones sin tipo (por ejemplo, las anteriores a que existiera el campo)
  types: { exercise_type: string | null; sessions: number; minutes: number }[];
};

async function getWorkoutStats(id_user: number, from: string): Promise<WorkoutStats> {
  const summary = await pool.query<Omit<WorkoutStats, "days">>(
    `SELECT count(*)::int AS sessions,
            count(DISTINCT workout_date)::int AS active_days,
            coalesce(sum(duration_minutes), 0)::int AS total_minutes,
            round(avg(duration_minutes))::int AS avg_minutes_per_session
     FROM workouts WHERE user_id = $1 AND workout_date >= $2`,
    [id_user, from],
  );
  const days = await pool.query<WorkoutStats["days"][number]>(
    `SELECT workout_date, sum(duration_minutes)::int AS total_minutes
     FROM workouts WHERE user_id = $1 AND workout_date >= $2
     GROUP BY workout_date ORDER BY workout_date`,
    [id_user, from],
  );
  // Una sesión con varios tipos cuenta una vez en cada uno y reparte sus minutos en partes iguales: así los minutos de todos los tipos suman el total
  const types = await pool.query<WorkoutStats["types"][number]>(
    `SELECT t AS exercise_type, count(*)::int AS sessions,
            round(sum(duration_minutes::numeric / greatest(cardinality(exercise_types), 1)))::int AS minutes
     FROM workouts
     CROSS JOIN LATERAL unnest(CASE WHEN cardinality(exercise_types) = 0 THEN ARRAY[NULL]::text[] ELSE exercise_types END) AS t
     WHERE user_id = $1 AND workout_date >= $2
     GROUP BY t ORDER BY minutes DESC, t`,
    [id_user, from],
  );
  return { ...summary.rows[0], days: days.rows, types: types.rows };
}

export default { createWorkout, listWorkouts, getWorkout, updateWorkout, deleteWorkout, getWorkoutStats };
