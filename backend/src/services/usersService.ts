import pool, { isUniqueViolation } from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import { hashPassword } from "../utils/passwords.ts";

export type RoleName = "owner" | "admin" | "member";

type CreatedUser = { id_user: number; username: string };

// El rol por defecto es member y el registro público nunca lo recibe del cliente
async function createUser(
  username: string,
  password: string,
  role_name: RoleName = "member",
): Promise<CreatedUser> {
  const password_hash = await hashPassword(password);
  try {
    const result = await pool.query<CreatedUser>(
      `INSERT INTO users (username, password_hash, role_id)
       VALUES ($1, $2, (SELECT id_role FROM roles WHERE role_name = $3))
       RETURNING id_user, username`,
      [username, password_hash, role_name],
    );
    return result.rows[0];
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "Ese nombre de usuario ya existe.");
    throw error;
  }
}

export default { createUser };
