import type { NextFunction, Request, Response } from "express";
import { currentUserId } from "../utils/session.ts";

export function requireLogin(req: Request, _res: Response, next: NextFunction): void {
  currentUserId(req);
  next();
}
