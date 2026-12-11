import type { Request, Response } from "express";
import mealsService from "../services/mealsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseDayQuery, parseFromDate, parseId, parseMealInput } from "../utils/validators.ts";

async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await mealsService.createMeal(currentUserId(req), parseMealInput(req.body)));
}

async function update(req: Request, res: Response): Promise<void> {
  const id_meal = parseId(req.params.id_meal);
  const input = parseMealInput(req.body);
  const meal = id_meal === null ? null : await mealsService.updateMeal(id_meal, currentUserId(req), input);
  if (!meal) throw new HttpError(404, "Comida no encontrada.");
  res.json(meal);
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

export default { create, update, list, stats, remove };
