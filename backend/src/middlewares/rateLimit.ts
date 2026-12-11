import type { Request, Response } from "express";
import rateLimit from "express-rate-limit";

const MINUTE = 60 * 1000;

function limiter(windowMinutes: number, limit: number, message: string) {
  return rateLimit({
    windowMs: windowMinutes * MINUTE,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      console.warn(`Límite excedido: ${req.method} ${req.originalUrl} desde ${req.ip}`);
      res.status(429).json({ error: message });
    },
  });
}

export const loginLimiter = limiter(15, 10, "Demasiados intentos de inicio de sesión. Espera unos minutos.");

export const registerLimiter = limiter(60, 5, "Demasiados registros desde esta red. Inténtalo más tarde.");

export const accountLimiter = limiter(15, 10, "Demasiados intentos. Espera unos minutos.");
