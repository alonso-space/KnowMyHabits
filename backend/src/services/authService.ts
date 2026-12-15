import { randomUUID } from "node:crypto";
import pool from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import { hashPassword, verifyPassword } from "../utils/passwords.ts";

type LoginRow = { id_user: number; password_hash: string; banned: boolean };

// Si el usuario no existe se verifica igual contra este hash: así la respuesta tarda lo mismo y no revela qué usuarios existen
const DUMMY_HASH = await hashPassword(randomUUID());

// Devuelve el id del usuario, o null si las credenciales no son correctas
async function login(username: string, password: string): Promise<number | null> {
  const result = await pool.query<LoginRow>(
    "SELECT id_user, password_hash, banned_at IS NOT NULL AS banned FROM users WHERE username = $1",
    [username],
  );
  const user = result.rows.at(0);
  const correct = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !correct) return null;
  // Solo se avisa del baneo a quien sabe la contraseña, para no revelar qué cuentas existen
  if (user.banned) throw new HttpError(403, "Tu cuenta está suspendida.");
  return user.id_user;
}

// Para confirmar acciones delicadas de alguien que ya inició sesión
async function confirmPassword(id_user: number, password: string): Promise<boolean> {
  const result = await pool.query<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id_user = $1",
    [id_user],
  );
  const user = result.rows.at(0);
  return user !== undefined && (await verifyPassword(password, user.password_hash));
}

export default { login, confirmPassword };
