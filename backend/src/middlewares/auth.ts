import type { NextFunction, Request, RequestHandler, Response } from "express";
import usersService from "../services/usersService.ts";
import type { RoleName, SessionUser } from "../services/usersService.ts";
import { HttpError } from "../utils/httpError.ts";
import { SESSION_COOKIE, cookieOptions, currentUserId, destroySession } from "../utils/session.ts";

// Consulta la base en cada petición: un baneo o cambio de rol se aplica al instante
async function loadUser(req: Request, res: Response): Promise<SessionUser> {
  const user = await usersService.findSessionUser(currentUserId(req));
  if (!user) {
    await destroySession(req);
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    throw new HttpError(401, "Debes iniciar sesión.");
  }
  res.locals.actor = user;
  return user;
}

// Admite cuentas suspendidas: solo para que vean su estado, descarguen sus datos o borren su cuenta
export async function requireAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
  await loadUser(req, res);
  next();
}

export async function requireLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const user = await loadUser(req, res);
  if (user.banned) throw new HttpError(403, "Tu cuenta está suspendida.");
  next();
}

// Va siempre después de requireLogin
export function requireRole(...roles: RoleName[]): RequestHandler {
  return (_req, res, next) => {
    if (!roles.includes(res.locals.actor?.role)) throw new HttpError(403, "No tienes permiso para hacer esto.");
    next();
  };
}
