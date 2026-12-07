import pool from "../database/pool.ts";
import type { SleepLogInput } from "../utils/validators.ts";

export type SleepLog = SleepLogInput & { id_sleep_log: number; duration_minutes: number };

export type SleepStats = {
  nights: number;
  avg_duration_minutes: number | null;
  avg_bedtime: string | null;
  avg_wake_time: string | null;
  days: SleepLog[];
};

// Minutos que pasan entre acostarse y despertar; si despierta "antes" en el reloj, cruzó la medianoche
const DURATION = "((EXTRACT(EPOCH FROM (wake_time - bedtime)) / 60)::int + 1440) % 1440";
// Constante fija, sin datos del usuario; evita repetir la lista en cada consulta
const COLUMNS = `id_sleep_log, sleep_date,
  to_char(bedtime, 'HH24:MI') AS bedtime,
  to_char(wake_time, 'HH24:MI') AS wake_time,
  ${DURATION} AS duration_minutes`;

// Una noche por fecha: guardar de nuevo la misma fecha la corrige en vez de duplicarla
async function saveSleepLog(id_user: number, input: SleepLogInput): Promise<SleepLog> {
  const result = await pool.query<SleepLog>(
    `INSERT INTO sleep_logs (user_id, sleep_date, bedtime, wake_time)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, sleep_date)
     DO UPDATE SET bedtime = EXCLUDED.bedtime, wake_time = EXCLUDED.wake_time
     RETURNING ${COLUMNS}`,
    [id_user, input.sleep_date, input.bedtime, input.wake_time],
  );
  return result.rows[0];
}

async function listSleepLogs(id_user: number): Promise<SleepLog[]> {
  const result = await pool.query<SleepLog>(
    `SELECT ${COLUMNS} FROM sleep_logs WHERE user_id = $1 ORDER BY sleep_date DESC`,
    [id_user],
  );
  return result.rows;
}

// Todas las consultas filtran por user_id: un usuario nunca ve ni toca las noches de otro
async function deleteSleepLog(id_sleep_log: number, id_user: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM sleep_logs WHERE id_sleep_log = $1 AND user_id = $2", [
    id_sleep_log,
    id_user,
  ]);
  return (result.rowCount ?? 0) > 0;
}

// La hora de acostarse se promedia en minutos desde las 12:00: así 23:30 y 00:30 quedan juntas
// (promediar el reloj directo daría ~12:00). Despertar no cruza la medianoche, se promedia tal cual.
async function getSleepStats(id_user: number, from: string): Promise<SleepStats> {
  const summary = await pool.query<Omit<SleepStats, "days">>(
    `WITH nights AS (
       SELECT ${DURATION} AS duration_minutes,
              ((EXTRACT(EPOCH FROM bedtime) / 60)::int + 720) % 1440 AS bed_from_noon,
              (EXTRACT(EPOCH FROM wake_time) / 60)::int AS wake_minutes
       FROM sleep_logs WHERE user_id = $1 AND sleep_date >= $2
     )
     SELECT count(*)::int AS nights,
            round(avg(duration_minutes))::int AS avg_duration_minutes,
            to_char(make_interval(mins => (round(avg(bed_from_noon))::int + 720) % 1440), 'HH24:MI') AS avg_bedtime,
            to_char(make_interval(mins => round(avg(wake_minutes))::int), 'HH24:MI') AS avg_wake_time
     FROM nights`,
    [id_user, from],
  );
  const days = await pool.query<SleepLog>(
    `SELECT ${COLUMNS} FROM sleep_logs WHERE user_id = $1 AND sleep_date >= $2 ORDER BY sleep_date`,
    [id_user, from],
  );
  return { ...summary.rows[0], days: days.rows };
}

export default { saveSleepLog, listSleepLogs, deleteSleepLog, getSleepStats };
