import type { Request, Response } from "express";
import sleepLogsService from "../services/sleepLogsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseFromDate, parseId, parseSleepLogInput } from "../utils/validators.ts";

async function save(req: Request, res: Response): Promise<void> {
  const input = parseSleepLogInput(req.body);
  res.status(201).json(await sleepLogsService.saveSleepLog(currentUserId(req), input));
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await sleepLogsService.listSleepLogs(currentUserId(req)));
}

async function stats(req: Request, res: Response): Promise<void> {
  const from = parseFromDate(req.query.from);
  res.json(await sleepLogsService.getSleepStats(currentUserId(req), from));
}

async function remove(req: Request, res: Response): Promise<void> {
  const id_sleep_log = parseId(req.params.id_sleep_log);
  const deleted = id_sleep_log !== null && (await sleepLogsService.deleteSleepLog(id_sleep_log, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Registro de sueño no encontrado.");
  res.status(204).end();
}

export default { save, list, stats, remove };
