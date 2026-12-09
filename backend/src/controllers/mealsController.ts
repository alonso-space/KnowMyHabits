import type { Request, Response } from "express";
import mealsService from "../services/mealsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseDayQuery, parseFromDate, parseId, parseMealInput } from "../utils/validators.ts";

async function create(req: Request, res: Response): Promise<void> {
  const meal = await mealsService.createMeal(currentUserId(req), parseMealInput(req.body));
  if (!meal) throw new HttpError(404, "Alimento no encontrado.");
  res.status(201).json(meal);
}

async function list(req: Request, res: Response): Promise<void> {
  const date = parseDayQuery(req.query.date);
  res.json(await mealsService.listMeals(currentUserId(req), date));
}

async function stats(req: Request, res: Response): Promise<void> {
  const from = parseFromDate(req.query.from);
  res.json(await mealsService.getMealStats(currentUserId(req), from));
}

async function remove(req: Request, res: Response): Promise<void> {
  const id_meal = parseId(req.params.id_meal);
  const deleted = id_meal !== null && (await mealsService.deleteMeal(id_meal, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Comida no encontrada.");
  res.status(204).end();
}

export default { create, list, stats, remove };
