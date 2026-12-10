import { randomUUID } from "node:crypto";
import pool from "../database/pool.ts";
import { hashPassword, verifyPassword } from "../utils/passwords.ts";

type LoginRow = { id_user: number; password_hash: string };

// Si el usuario no existe se verifica igual contra este hash: así la respuesta tarda lo mismo y no revela qué usuarios existen
const DUMMY_HASH = await hashPassword(randomUUID());

// Devuelve el id del usuario, o null si las credenciales no son correctas
async function login(username: string, password: string): Promise<number | null> {
  const result = await pool.query<LoginRow>(
    "SELECT id_user, password_hash FROM users WHERE username = $1",
    [username],
  );
  const user = result.rows.at(0);
  const correct = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  return user && correct ? user.id_user : null;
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
