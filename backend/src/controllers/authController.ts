import type { Request, Response } from "express";
import { settings } from "../env.ts";
import authService from "../services/authService.ts";
import usersService from "../services/usersService.ts";
import { HttpError } from "../utils/httpError.ts";
import {
  SESSION_COOKIE,
  cookieOptions,
  destroySession,
  regenerateSession,
} from "../utils/session.ts";
import { parseNewCredentials } from "../utils/credentials.ts";
import { parseUsername } from "../utils/validators.ts";

async function login(req: Request, res: Response): Promise<void> {
  const username = parseUsername(req.body?.username);
  const password = req.body?.password;
  if (username === null || typeof password !== "string") {
    throw new HttpError(400, "Escribe usuario y contraseña.");
  }
  const id_user = await authService.login(username, password);
  if (id_user === null)
    throw new HttpError(401, "Usuario o contraseña incorrectos.");
  // Id de sesión nuevo al entrar: evita que un id anterior (fijado por otro) siga siendo válido
  await regenerateSession(req);
  req.session.id_user = id_user;
  res.json({ id_user });
}

async function register(req: Request, res: Response): Promise<void> {
  if (!settings.guestRegister)
    throw new HttpError(403, "El registro está deshabilitado.");
  const { username, password } = parseNewCredentials(req.body);
  const user = await usersService.createUser(username, password);
  res.status(201).json(user);
}

async function logout(req: Request, res: Response): Promise<void> {
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}

// El frontend lo usa para saber si hay sesión y qué rol tiene (solo para mostrar u ocultar el panel; la API vuelve a comprobarlo)
function me(_req: Request, res: Response): void {
  res.json(res.locals.actor);
}

export default { login, register, logout, me };
