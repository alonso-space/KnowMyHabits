import type { Request } from "express";
import { settings } from "../env.ts";
import { HttpError } from "./httpError.ts";

declare module "express-session" {
  interface SessionData {
    id_user: number;
  }
}

export const SESSION_COOKIE = "kmh.sid";

// strict: el navegador no envía la cookie en peticiones que vienen de otro sitio (protege de CSRF)
export const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: settings.cookieSecure,
} as const;

export function regenerateSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

export function destroySession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
}

// Lanza 401 si no hay sesión; así los controllers siempre reciben un id válido
export function currentUserId(req: Request): number {
  const id_user = req.session.id_user;
  if (id_user === undefined) throw new HttpError(401, "Debes iniciar sesión.");
  return id_user;
}
