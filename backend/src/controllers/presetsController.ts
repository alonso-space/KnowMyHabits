import type { Request, Response } from "express";
import mealsService from "../services/mealsService.ts";
import presetsService from "../services/presetsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseId, parsePresetApplyInput, parsePresetInput } from "../utils/validators.ts";

async function create(req: Request, res: Response): Promise<void> {
  const input = parsePresetInput(req.body);
  const preset = await presetsService.createPreset(currentUserId(req), input);
  if (!preset) throw new HttpError(404, "Alimento no encontrado.");
  res.status(201).json(preset);
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await presetsService.listPresets(currentUserId(req)));
}

// Registra el preset como una comida nueva en el día pedido, con los valores actuales del catálogo
async function apply(req: Request, res: Response): Promise<void> {
  const id_user = currentUserId(req);
  const id_meal_preset = parseId(req.params.id_meal_preset);
  const meal_date = parsePresetApplyInput(req.body);
  const preset = id_meal_preset === null ? null : await presetsService.getPresetMealInput(id_meal_preset, id_user);
  if (!preset) throw new HttpError(404, "Preset no encontrado.");
  if (preset.items.length === 0) throw new HttpError(400, "El preset ya no tiene alimentos.");
  const meal = await mealsService.createMeal(id_user, { meal_date, ...preset });
  if (!meal) throw new HttpError(404, "Alimento no encontrado.");
  res.status(201).json(meal);
}

async function remove(req: Request, res: Response): Promise<void> {
  const id_meal_preset = parseId(req.params.id_meal_preset);
  const deleted = id_meal_preset !== null && (await presetsService.deletePreset(id_meal_preset, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Preset no encontrado.");
  res.status(204).end();
}

export default { create, list, apply, remove };
