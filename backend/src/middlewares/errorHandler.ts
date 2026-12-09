import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../utils/httpError.ts";

// express.json y express.raw lanzan errores 4xx propios (JSON mal formado, cuerpo muy grande)
function getClientStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  const { status } = error;
  return typeof status === "number" && status >= 400 && status < 500 ? status : null;
}

// Express reconoce un manejador de errores por sus 4 parámetros, aunque _next no se use
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const status = getClientStatus(error);
  if (status !== null) {
    res.status(status).json({ error: status === 413 ? "El contenido es demasiado grande." : "Solicitud inválida." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Error interno del servidor." });
}
