import type { Request, Response } from "express";
import accountService from "../services/accountService.ts";
import authService from "../services/authService.ts";
import usersService from "../services/usersService.ts";
import { HttpError } from "../utils/httpError.ts";
import { SESSION_COOKIE, cookieOptions, destroySession, currentUserId } from "../utils/session.ts";

async function exportData(req: Request, res: Response): Promise<void> {
  const data = await accountService.exportData(currentUserId(req));
  const day = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Disposition", `attachment; filename="kmh-datos-${day}.json"`);
  // Son datos personales: que ningún proxy ni navegador guarde una copia
  res.setHeader("Cache-Control", "no-store");
  res.json(data);
}

// Pide la contraseña aunque haya sesión: borrar es irreversible y una sesión robada no debería bastar
async function remove(req: Request, res: Response): Promise<void> {
  const id_user = currentUserId(req);
  const password = req.body?.password;
  if (typeof password !== "string") {
    throw new HttpError(400, "Escribe tu contraseña para confirmar.");
  }
  if (!(await authService.confirmPassword(id_user, password))) {
    throw new HttpError(403, "Contraseña incorrecta.");
  }
  if (!(await usersService.deleteUser(id_user))) {
    throw new HttpError(409, "Eres el único propietario: crea otro antes de borrar tu cuenta.");
  }
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}

export default { exportData, remove };
