import { HttpError } from "./httpError.ts";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  isValidPassword,
  parseUsername,
} from "./validators.ts";

// Mismas reglas para el registro público y para las cuentas que crea el owner
export function parseNewCredentials(body: unknown): { username: string; password: string } {
  const data = (body ?? {}) as Record<string, unknown>;
  const username = parseUsername(data.username);
  const password = data.password;
  if (username === null) {
    throw new HttpError(400, `El usuario debe tener entre 1 y ${USERNAME_MAX_LENGTH} caracteres.`);
  }
  if (!isValidPassword(password)) {
    throw new HttpError(400, `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`);
  }
  return { username, password };
}
