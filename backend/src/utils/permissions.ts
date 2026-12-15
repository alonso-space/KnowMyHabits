import type { RoleName } from "../services/usersService.ts";

export type Actor = { id_user: number; role: RoleName; trusted: boolean };
export type Target = { id_user: number; role: RoleName; banned: boolean; banned_by_owner: boolean };

// Regla base: nadie actúa sobre sí mismo ni sobre un owner
function isProtected(actor: Actor, target: Target): boolean {
  return actor.id_user === target.id_user || target.role === "owner";
}

export function canBan(actor: Actor, target: Target): boolean {
  if (isProtected(actor, target)) return false;
  if (actor.role === "owner") return true;
  return actor.role === "admin" && target.role === "member";
}

// Quien puede banear puede desbanear, salvo que el baneo sea del owner
export function canUnban(actor: Actor, target: Target): boolean {
  return canBan(actor, target) && (actor.role === "owner" || !target.banned_by_owner);
}

// Un admin trusted solo borra members ya baneados: el baneo se puede deshacer y el borrado no
export function canDelete(actor: Actor, target: Target): boolean {
  if (isProtected(actor, target)) return false;
  if (actor.role === "owner") return true;
  return actor.role === "admin" && actor.trusted && target.role === "member" && target.banned;
}

export function canManageRoles(actor: Actor, target: Target): boolean {
  return actor.role === "owner" && !isProtected(actor, target);
}
