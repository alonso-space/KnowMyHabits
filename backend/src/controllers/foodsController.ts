import type { Request, Response } from "express";
import foodsService from "../services/foodsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { parseImageBody } from "../utils/images.ts";
import { currentUserId } from "../utils/session.ts";
import { parseFoodInput, parseId } from "../utils/validators.ts";

async function create(req: Request, res: Response): Promise<void> {
  const input = parseFoodInput(req.body);
  res.status(201).json(await foodsService.createFood(currentUserId(req), input));
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await foodsService.listFoods(currentUserId(req)));
}

async function update(req: Request, res: Response): Promise<void> {
  const id_food = parseId(req.params.id_food);
  const input = parseFoodInput(req.body);
  const food = id_food === null ? null : await foodsService.updateFood(id_food, currentUserId(req), input);
  if (!food) throw new HttpError(404, "Alimento no encontrado.");
  res.json(food);
}

async function remove(req: Request, res: Response): Promise<void> {
  const id_food = parseId(req.params.id_food);
  const deleted = id_food !== null && (await foodsService.deleteFood(id_food, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Alimento no encontrado.");
  res.status(204).end();
}

// no-cache: el navegador guarda la foto pero pregunta si cambió (ETag) antes de usarla; private: nada de cachés compartidas
async function getImage(req: Request, res: Response): Promise<void> {
  const id_food = parseId(req.params.id_food);
  const image = id_food === null ? null : await foodsService.getFoodImage(id_food, currentUserId(req));
  if (!image) throw new HttpError(404, "Imagen no encontrada.");
  res.set({
    "Content-Type": image.content_type,
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  res.send(image.data);
}

async function putImage(req: Request, res: Response): Promise<void> {
  const id_food = parseId(req.params.id_food);
  const image = parseImageBody(req.body);
  const saved = id_food !== null && (await foodsService.saveFoodImage(id_food, currentUserId(req), image));
  if (!saved) throw new HttpError(404, "Alimento no encontrado.");
  res.status(204).end();
}

async function removeImage(req: Request, res: Response): Promise<void> {
  const id_food = parseId(req.params.id_food);
  const deleted = id_food !== null && (await foodsService.deleteFoodImage(id_food, currentUserId(req)));
  if (!deleted) throw new HttpError(404, "Imagen no encontrada.");
  res.status(204).end();
}

export default { create, list, update, remove, getImage, putImage, removeImage };
