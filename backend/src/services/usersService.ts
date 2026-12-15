import pool, { isUniqueViolation } from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import { hashPassword } from "../utils/passwords.ts";
import type { Actor } from "../utils/permissions.ts";

export type RoleName = "owner" | "admin" | "member";

type CreatedUser = { id_user: number; username: string };

// Siempre crea members: el único owner nace en bootstrap.ts y los admins se ascienden desde el panel
async function createUser(username: string, password: string): Promise<CreatedUser> {
  const password_hash = await hashPassword(password);
  try {
    const result = await pool.query<CreatedUser>(
      `INSERT INTO users (username, password_hash, role_id)
       VALUES ($1, $2, (SELECT id_role FROM roles WHERE role_name = 'member'))
       RETURNING id_user, username`,
      [username, password_hash],
    );
    return result.rows[0];
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "Ese nombre de usuario ya existe.");
    throw error;
  }
}

export type SessionUser = Actor & { banned: boolean };

async function findSessionUser(id_user: number): Promise<SessionUser | undefined> {
  const result = await pool.query<SessionUser>(
    `SELECT u.id_user, r.role_name AS role, u.trusted, u.banned_at IS NOT NULL AS banned
     FROM users u JOIN roles r ON r.id_role = u.role_id
     WHERE u.id_user = $1`,
    [id_user],
  );
  return result.rows.at(0);
}

// Cierra las sesiones de todos sus dispositivos
async function closeSessions(id_user: number): Promise<void> {
  await pool.query("DELETE FROM session WHERE sess ->> 'id_user' = $1", [String(id_user)]);
}

async function changePassword(id_user: number, password: string): Promise<void> {
  const password_hash = await hashPassword(password);
  await pool.query("UPDATE users SET password_hash = $1 WHERE id_user = $2", [password_hash, id_user]);
  await closeSessions(id_user);
}

// Todas las tablas con datos del usuario tienen ON DELETE CASCADE: borrar su fila en users borra todo lo suyo.
// El propietario no se borra: es único y sin él nadie podría administrar la instalación (el arranque solo crea uno si la base está vacía)
async function deleteUser(id_user: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM users
     WHERE id_user = $1
       AND role_id <> (SELECT id_role FROM roles WHERE role_name = 'owner')`,
    [id_user],
  );
  if ((result.rowCount ?? 0) === 0) return false;
  await closeSessions(id_user);
  return true;
}

export default { createUser, findSessionUser, closeSessions, changePassword, deleteUser };
