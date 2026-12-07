import type { Request, Response } from "express";
import streaksService from "../services/streaksService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseClientToday, parseId, parseStreakInput } from "../utils/validators.ts";

function bodyToday(req: Request): string {
  return parseClientToday((req.body as { today?: unknown } | undefined)?.today);
}

function parseStreakId(req: Request): number {
  const id_streak = parseId(req.params.id_streak);
  if (id_streak === null) throw new HttpError(404, "Racha no encontrada.");
  return id_streak;
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await streaksService.listStreaks(currentUserId(req), parseClientToday(req.query.today)));
}

async function create(req: Request, res: Response): Promise<void> {
  const input = parseStreakInput(req.body);
  res.status(201).json(await streaksService.createStreak(currentUserId(req), input, bodyToday(req)));
}

async function update(req: Request, res: Response): Promise<void> {
  const input = parseStreakInput(req.body);
  const streak = await streaksService.updateStreak(parseStreakId(req), currentUserId(req), input, bodyToday(req));
  if (!streak) throw new HttpError(404, "Racha no encontrada.");
  res.json(streak);
}

async function light(req: Request, res: Response): Promise<void> {
  const streak = await streaksService.lightStreak(parseStreakId(req), currentUserId(req), bodyToday(req));
  if (!streak) throw new HttpError(404, "Racha no encontrada.");
  res.json(streak);
}

async function extinguish(req: Request, res: Response): Promise<void> {
  const streak = await streaksService.extinguishStreak(parseStreakId(req), currentUserId(req), bodyToday(req));
  if (!streak) throw new HttpError(404, "Racha no encontrada.");
  res.json(streak);
}

async function remove(req: Request, res: Response): Promise<void> {
  if (!(await streaksService.deleteStreak(parseStreakId(req), currentUserId(req)))) throw new HttpError(404, "Racha no encontrada.");
  res.status(204).end();
}

export default { list, create, update, light, extinguish, remove };
