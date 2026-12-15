import type { Request, Response } from "express";
import adminService from "../services/adminService.ts";
import authService from "../services/authService.ts";
import usersService from "../services/usersService.ts";
import { parseNewCredentials } from "../utils/credentials.ts";
import { HttpError } from "../utils/httpError.ts";
import type { Actor } from "../utils/permissions.ts";
import { parseId, parseRoleInput } from "../utils/validators.ts";

// requireLogin ya dejó al actor, leído de la base, en res.locals
function actorOf(res: Response): Actor {
  return res.locals.actor;
}

function targetIdOf(req: Request): number {
  const id_user = parseId(req.params.id_user);
  if (id_user === null) throw new HttpError(404, "Usuario no encontrado.");
  return id_user;
}

async function listUsers(_req: Request, res: Response): Promise<void> {
  res.json(await adminService.listUsers(actorOf(res)));
}

// Siempre crea members; el rol se cambia después, en una acción aparte
async function createUser(req: Request, res: Response): Promise<void> {
  const { username, password } = parseNewCredentials(req.body);
  const user = await usersService.createUser(username, password);
  res.status(201).json(user);
}

async function banUser(req: Request, res: Response): Promise<void> {
  await adminService.banUser(actorOf(res), targetIdOf(req));
  res.status(204).end();
}

async function unbanUser(req: Request, res: Response): Promise<void> {
  await adminService.unbanUser(actorOf(res), targetIdOf(req));
  res.status(204).end();
}

async function removeUser(req: Request, res: Response): Promise<void> {
  const actor = actorOf(res);
  const id_user = targetIdOf(req);
  // Borrar es irreversible: una sesión robada no debería bastar
  const password = req.body?.password;
  if (typeof password !== "string" || !(await authService.confirmPassword(actor.id_user, password))) {
    throw new HttpError(403, "Contraseña incorrecta.");
  }
  await adminService.removeUser(actor, id_user);
  res.status(204).end();
}

async function setRole(req: Request, res: Response): Promise<void> {
  const id_user = targetIdOf(req);
  const { role, trusted } = parseRoleInput(req.body);
  await adminService.setRole(actorOf(res), id_user, role, trusted);
  res.status(204).end();
}

export default { listUsers, createUser, banUser, unbanUser, removeUser, setRole };
