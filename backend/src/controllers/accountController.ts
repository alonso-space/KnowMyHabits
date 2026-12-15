import type { Request, Response } from "express";
import accountService from "../services/accountService.ts";
import authService from "../services/authService.ts";
import importService from "../services/importService.ts";
import usersService from "../services/usersService.ts";
import { HttpError } from "../utils/httpError.ts";
import { parseImportData } from "../utils/importData.ts";
import {
  SESSION_COOKIE,
  cookieOptions,
  currentUserId,
  destroySession,
  regenerateSession,
} from "../utils/session.ts";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, isValidPassword } from "../utils/validators.ts";

async function exportData(req: Request, res: Response): Promise<void> {
  const data = await accountService.exportData(currentUserId(req));
  const day = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Disposition", `attachment; filename="kmh-datos-${day}.json"`);
  // Son datos personales: que ningún proxy ni navegador guarde una copia
  res.setHeader("Cache-Control", "no-store");
  res.json(data);
}

// Pide la contraseña actual para que una sesión robada no baste para quedarse con la cuenta
async function changePassword(req: Request, res: Response): Promise<void> {
  const id_user = currentUserId(req);
  const current_password = req.body?.current_password;
  const new_password = req.body?.new_password;
  if (typeof current_password !== "string") {
    throw new HttpError(400, "Escribe tu contraseña actual.");
  }
  if (!isValidPassword(new_password)) {
    throw new HttpError(400, `La contraseña nueva debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`);
  }
  if (new_password === current_password) {
    throw new HttpError(400, "La contraseña nueva debe ser distinta de la actual.");
  }
  if (!(await authService.confirmPassword(id_user, current_password))) {
    throw new HttpError(403, "Contraseña actual incorrecta.");
  }
  await usersService.changePassword(id_user, new_password);
  // Se cerraron todas las sesiones; este dispositivo recibe una nueva
  await regenerateSession(req);
  req.session.id_user = id_user;
  res.status(204).end();
}

// Reemplazar borra lo que había: pide la contraseña igual que borrar la cuenta
async function importData(req: Request, res: Response): Promise<void> {
  const id_user = currentUserId(req);
  const password = req.body?.password;
  if (typeof password !== "string" || !(await authService.confirmPassword(id_user, password))) {
    throw new HttpError(403, "Contraseña incorrecta.");
  }
  await importService.replaceData(id_user, parseImportData(req.body?.data));
  res.status(204).end();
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
    throw new HttpError(409, "El propietario no puede borrar su cuenta.");
  }
  await destroySession(req);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
}

export default { exportData, importData, changePassword, remove };
