import pool from "../database/pool.ts";
import { computeStreakStatus } from "../utils/streakStatus.ts";
import type { StreakStatus } from "../utils/streakStatus.ts";
import type { StreakInput } from "../utils/validators.ts";

type StreakRow = StreakInput & { id_streak: number; extinguished_on: string | null };
export type Streak = Omit<StreakRow, "extinguished_on"> & StreakStatus;

const COLUMNS = "id_streak, name, description, goal, flame_color, extinguished_on";

// Todas las consultas filtran por user_id: un usuario nunca ve ni toca las rachas de otro
async function listStreaks(id_user: number, today: string): Promise<Streak[]> {
  const streaks = await pool.query<StreakRow>(`SELECT ${COLUMNS} FROM streaks WHERE user_id = $1 ORDER BY id_streak`, [id_user]);
  const ids = streaks.rows.map((streak) => streak.id_streak);
  const checkins = await pool.query<{ streak_id: number; checkin_date: string }>(
    "SELECT streak_id, checkin_date FROM streak_checkins WHERE streak_id = ANY($1::int[])",
    [ids],
  );
  return streaks.rows.map(({ extinguished_on, ...streak }) => {
    const dates = checkins.rows.filter((row) => row.streak_id === streak.id_streak).map((row) => row.checkin_date);
    return { ...streak, ...computeStreakStatus(dates, today, extinguished_on) };
  });
}

async function getStreak(id_streak: number, id_user: number, today: string): Promise<Streak | null> {
  const streaks = await listStreaks(id_user, today);
  return streaks.find((streak) => streak.id_streak === id_streak) ?? null;
}

async function createStreak(id_user: number, input: StreakInput, today: string): Promise<Streak> {
  const result = await pool.query<{ id_streak: number }>(
    "INSERT INTO streaks (user_id, name, description, goal, flame_color) VALUES ($1, $2, $3, $4, $5) RETURNING id_streak",
    [id_user, input.name, input.description, input.goal, input.flame_color],
  );
  return (await getStreak(result.rows[0].id_streak, id_user, today))!;
}

// Solo cambia los textos y el color: el historial de días y el estado de la llama no se tocan
async function updateStreak(id_streak: number, id_user: number, input: StreakInput, today: string): Promise<Streak | null> {
  const result = await pool.query(
    "UPDATE streaks SET name = $3, description = $4, goal = $5, flame_color = $6 WHERE id_streak = $1 AND user_id = $2",
    [id_streak, id_user, input.name, input.description, input.goal, input.flame_color],
  );
  if (result.rowCount === 0) return null;
  return getStreak(id_streak, id_user, today);
}

// Encender hoy es idempotente; si estaba apagada a mano, la cuenta vuelve a empezar desde hoy
async function lightStreak(id_streak: number, id_user: number, today: string): Promise<Streak | null> {
  const owned = await pool.query("SELECT 1 FROM streaks WHERE id_streak = $1 AND user_id = $2", [id_streak, id_user]);
  if (owned.rowCount === 0) return null;
  await pool.query("INSERT INTO streak_checkins (streak_id, checkin_date) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id_streak, today]);
  await pool.query("UPDATE streaks SET extinguished_on = $2::date - 1 WHERE id_streak = $1 AND extinguished_on IS NOT NULL", [id_streak, today]);
  return getStreak(id_streak, id_user, today);
}

async function extinguishStreak(id_streak: number, id_user: number, today: string): Promise<Streak | null> {
  const result = await pool.query("UPDATE streaks SET extinguished_on = $3 WHERE id_streak = $1 AND user_id = $2", [id_streak, id_user, today]);
  if (result.rowCount === 0) return null;
  return getStreak(id_streak, id_user, today);
}

async function deleteStreak(id_streak: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM streaks WHERE id_streak = $1 AND user_id = $2", [id_streak, id_user]);
  return (result.rowCount ?? 0) > 0;
}

export default { listStreaks, createStreak, updateStreak, lightStreak, extinguishStreak, deleteStreak };
