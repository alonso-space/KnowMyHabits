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
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  isValidPassword,
  parseUsername,
} from "../utils/validators.ts";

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
  (req as Request & { session: { id_user: number } }).session.id_user = id_user;
  res.json({ id_user });
}

async function register(req: Request, res: Response): Promise<void> {
  if (!settings.guestRegister)
    throw new HttpError(403, "El registro está deshabilitado.");
  const username = parseUsername(req.body?.username);
  const password = req.body?.password;
  if (username === null) {
    throw new HttpError(
      400,
      `El usuario debe tener entre 1 y ${USERNAME_MAX_LENGTH} caracteres.`,
    );
  }
  if (!isValidPassword(password)) {
    throw new HttpError(
      400,
      `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`,
    );
  }
  const user = await usersService.createUser(username, password);
  res.status(201).json(user);
}

async function logout(req: Request, res: Response): Promise<void> {
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}

export default { login, register, logout };
