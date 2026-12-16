import type { Request, Response } from "express";
import bodyService from "../services/bodyService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseBodyGoalInput, parseBodyProfileInput, parseFromDate, parseId, parseWeightLogInput } from "../utils/validators.ts";

async function summary(req: Request, res: Response): Promise<void> {
  res.json(await bodyService.getSummary(currentUserId(req)));
}

async function saveProfile(req: Request, res: Response): Promise<void> {
  const input = parseBodyProfileInput(req.body);
  res.json(await bodyService.saveProfile(currentUserId(req), input));
}

async function saveGoal(req: Request, res: Response): Promise<void> {
  const input = parseBodyGoalInput(req.body);
  res.json(await bodyService.saveGoal(currentUserId(req), input));
}

async function removeGoal(req: Request, res: Response): Promise<void> {
  await bodyService.removeGoal(currentUserId(req));
  res.status(204).end();
}

async function saveWeight(req: Request, res: Response): Promise<void> {
  const input = parseWeightLogInput(req.body);
  res.status(201).json(await bodyService.saveWeightLog(currentUserId(req), input));
}

async function weightStats(req: Request, res: Response): Promise<void> {
  const from = parseFromDate(req.query.from);
  res.json(await bodyService.getWeightStats(currentUserId(req), from));
}

async function removeWeight(req: Request, res: Response): Promise<void> {
  const id_weight_log = parseId(req.params.id_weight_log);
  const deleted = id_weight_log !== null && (await bodyService.deleteWeightLog(id_weight_log, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Registro de peso no encontrado.");
  res.status(204).end();
}

export default { summary, saveProfile, saveGoal, removeGoal, saveWeight, weightStats, removeWeight };
