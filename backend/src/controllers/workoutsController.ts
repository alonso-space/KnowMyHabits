import type { Request, Response } from "express";
import workoutsService from "../services/workoutsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseFromDate, parseId, parseWorkoutInput } from "../utils/validators.ts";

const NOT_FOUND = "Entrenamiento no encontrado.";

function workoutIdFrom(req: Request): number {
  const id_workout = parseId(req.params.id_workout);
  if (id_workout === null) throw new HttpError(404, NOT_FOUND);
  return id_workout;
}

async function create(req: Request, res: Response): Promise<void> {
  const input = parseWorkoutInput(req.body);
  const workout = await workoutsService.createWorkout(currentUserId(req), input);
  res.status(201).json(workout);
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await workoutsService.listWorkouts(currentUserId(req)));
}

async function stats(req: Request, res: Response): Promise<void> {
  const from = parseFromDate(req.query.from);
  res.json(await workoutsService.getWorkoutStats(currentUserId(req), from));
}

async function get(req: Request, res: Response): Promise<void> {
  const workout = await workoutsService.getWorkout(workoutIdFrom(req), currentUserId(req));
  if (!workout) throw new HttpError(404, NOT_FOUND);
  res.json(workout);
}

async function update(req: Request, res: Response): Promise<void> {
  const id_workout = workoutIdFrom(req);
  const input = parseWorkoutInput(req.body);
  const workout = await workoutsService.updateWorkout(id_workout, currentUserId(req), input);
  if (!workout) throw new HttpError(404, NOT_FOUND);
  res.json(workout);
}

async function remove(req: Request, res: Response): Promise<void> {
  const deleted = await workoutsService.deleteWorkout(workoutIdFrom(req), currentUserId(req));
  if (!deleted) throw new HttpError(404, NOT_FOUND);
  res.status(204).end();
}

export default { create, list, stats, get, update, remove };
