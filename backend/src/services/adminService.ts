import type { PoolClient } from "pg";
import pool from "../database/pool.ts";
import { HttpError } from "../utils/httpError.ts";
import { canBan, canDelete, canManageRoles, canUnban } from "../utils/permissions.ts";
import type { Actor, Target } from "../utils/permissions.ts";
import type { AssignableRole } from "../utils/validators.ts";
import usersService from "./usersService.ts";
import type { RoleName } from "./usersService.ts";

type UserRow = {
  id_user: number;
  username: string;
  role: RoleName;
  trusted: boolean;
  banned_at: Date | null;
  registered_at: Date;
};

export type AdminUser = UserRow & {
  can_ban: boolean;
  can_unban: boolean;
  can_delete: boolean;
  can_set_role: boolean;
};

// Verdadero si quien puso el baneo es el propietario
const BANNED_BY_OWNER = `EXISTS (
  SELECT 1 FROM users b JOIN roles br ON br.id_role = b.role_id
  WHERE b.id_user = u.banned_by AND br.role_name = 'owner'
) AS banned_by_owner`;

type Permission = (actor: Actor, target: Target) => boolean;

// Cada usuario trae lo que el actor puede hacerle: las reglas viven solo en permissions.ts y la interfaz no las duplica.
// Es solo para mostrar botones; quien manda es la comprobación de cada acción
async function listUsers(actor: Actor): Promise<AdminUser[]> {
  const result = await pool.query<UserRow & { banned_by_owner: boolean }>(
    `SELECT u.id_user, u.username, r.role_name AS role, u.trusted, u.banned_at, u.registered_at, ${BANNED_BY_OWNER}
     FROM users u JOIN roles r ON r.id_role = u.role_id
     ORDER BY u.registered_at, u.id_user`,
  );
  return result.rows.map(({ banned_by_owner, ...user }) => {
    const target: Target = { id_user: user.id_user, role: user.role, banned: user.banned_at !== null, banned_by_owner };
    return {
      ...user,
      can_ban: canBan(actor, target),
      can_unban: canUnban(actor, target),
      can_delete: canDelete(actor, target),
      can_set_role: canManageRoles(actor, target),
    };
  });
}

// FOR UPDATE bloquea la fila hasta el COMMIT: el rol o el baneo del objetivo no pueden cambiar entre comprobar el permiso y actuar
async function lockTarget(client: PoolClient, id_user: number): Promise<Target> {
  const result = await client.query<Target>(
    `SELECT u.id_user, r.role_name AS role, u.banned_at IS NOT NULL AS banned, ${BANNED_BY_OWNER}
     FROM users u JOIN roles r ON r.id_role = u.role_id
     WHERE u.id_user = $1
     FOR UPDATE OF u`,
    [id_user],
  );
  const target = result.rows.at(0);
  if (!target) throw new HttpError(404, "Usuario no encontrado.");
  return target;
}

// Todas las acciones de moderación pasan por aquí: bloquear al objetivo, comprobar el permiso y actuar en una sola transacción
async function actOnUser(
  actor: Actor,
  id_user: number,
  label: string,
  isAllowed: Permission,
  action: (client: PoolClient) => Promise<unknown>,
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const target = await lockTarget(client, id_user);
    if (!isAllowed(actor, target)) throw new HttpError(403, "No tienes permiso para hacer esto.");
    await action(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  console.log(`Admin: el usuario ${actor.id_user} hizo "${label}" sobre el usuario ${id_user}.`);
}

// requireLogin ya corta el acceso de un baneado en la siguiente petición; cerrar sus sesiones además las saca de la tabla
async function banUser(actor: Actor, id_user: number): Promise<void> {
  await actOnUser(actor, id_user, "ban", canBan, (client) =>
    client.query(
      `UPDATE users SET banned_at = COALESCE(banned_at, now()),
         banned_by = CASE WHEN banned_at IS NULL OR $3 THEN $2::integer ELSE banned_by END
       WHERE id_user = $1`,
      [id_user, actor.id_user, actor.role === "owner"],
    ),
  );
  await usersService.closeSessions(id_user);
}

// Un admin no puede deshacer un baneo del propietario
async function unbanUser(actor: Actor, id_user: number): Promise<void> {
  await actOnUser(actor, id_user, "unban", canUnban, (client) =>
    client.query("UPDATE users SET banned_at = NULL, banned_by = NULL WHERE id_user = $1", [id_user]),
  );
}

// El bloqueo de fila importa aquí: un admin trusted solo borra baneados y nadie puede desbanear al objetivo justo antes del DELETE
async function removeUser(actor: Actor, id_user: number): Promise<void> {
  await actOnUser(actor, id_user, "delete", canDelete, (client) =>
    client.query("DELETE FROM users WHERE id_user = $1", [id_user]),
  );
  await usersService.closeSessions(id_user);
}

// El rol se lee de la base en cada petición, así que el cambio se aplica al instante sin cerrar sesiones
async function setRole(actor: Actor, id_user: number, role: AssignableRole, trusted: boolean): Promise<void> {
  await actOnUser(actor, id_user, `role ${role}${trusted ? " trusted" : ""}`, canManageRoles, (client) =>
    client.query(
      "UPDATE users SET role_id = (SELECT id_role FROM roles WHERE role_name = $2), trusted = $3 WHERE id_user = $1",
      [id_user, role, trusted],
    ),
  );
}

export default { listUsers, banUser, unbanUser, removeUser, setRole };
