import type { Request, Response } from "express";
import { isUniqueViolation } from "../database/pool.ts";
import walletsService from "../services/walletsService.ts";
import { HttpError } from "../utils/httpError.ts";
import { currentUserId } from "../utils/session.ts";
import { parseId } from "../utils/validators.ts";
import { parseTagInput, parseTransactionInput, parseWalletInput } from "../utils/walletValidators.ts";

function requireId(value: unknown): number {
  const id = parseId(value);
  if (id === null) throw new HttpError(404, "No encontrado.");
  return id;
}

async function list(req: Request, res: Response): Promise<void> {
  res.json(await walletsService.listWallets(currentUserId(req)));
}

async function create(req: Request, res: Response): Promise<void> {
  const input = parseWalletInput(req.body);
  try {
    res.status(201).json(await walletsService.createWallet(currentUserId(req), input));
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "Ya tienes una wallet con ese nombre.");
    throw error;
  }
}

async function remove(req: Request, res: Response): Promise<void> {
  const deleted = await walletsService.deleteWallet(requireId(req.params.id_wallet), currentUserId(req));
  if (!deleted) throw new HttpError(404, "Wallet no encontrada.");
  res.status(204).end();
}

async function tags(req: Request, res: Response): Promise<void> {
  res.json(await walletsService.listTags(currentUserId(req)));
}

// Crear y renombrar comparten el mismo error de nombre repetido
async function uniqueTag<T>(query: Promise<T>): Promise<T> {
  try {
    return await query;
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, "Ya tienes una etiqueta con ese nombre.");
    throw error;
  }
}

async function createTag(req: Request, res: Response): Promise<void> {
  const input = parseTagInput(req.body);
  res.status(201).json(await uniqueTag(walletsService.createTag(currentUserId(req), input)));
}

async function updateTag(req: Request, res: Response): Promise<void> {
  const id_tag = requireId(req.params.id_tag);
  const input = parseTagInput(req.body);
  const updated = await uniqueTag(walletsService.updateTag(id_tag, currentUserId(req), input));
  if (updated === null) throw new HttpError(404, "Etiqueta no encontrada.");
  res.json(updated);
}

async function removeTag(req: Request, res: Response): Promise<void> {
  const deleted = await walletsService.deleteTag(requireId(req.params.id_tag), currentUserId(req));
  if (!deleted) throw new HttpError(404, "Etiqueta no encontrada.");
  res.status(204).end();
}

async function listTransactions(req: Request, res: Response): Promise<void> {
  const transactions = await walletsService.listTransactions(requireId(req.params.id_wallet), currentUserId(req));
  if (transactions === null) throw new HttpError(404, "Wallet no encontrada.");
  res.json(transactions);
}

async function createTransaction(req: Request, res: Response): Promise<void> {
  const id_wallet = requireId(req.params.id_wallet);
  const input = parseTransactionInput(req.body);
  const created = await walletsService.createTransaction(id_wallet, currentUserId(req), input);
  if (created === null) throw new HttpError(404, "Wallet o etiqueta no encontrada.");
  res.status(201).json(created);
}

async function removeTransaction(req: Request, res: Response): Promise<void> {
  const deleted = await walletsService.deleteTransaction(
    requireId(req.params.id_transaction),
    requireId(req.params.id_wallet),
    currentUserId(req),
  );
  if (!deleted) throw new HttpError(404, "Movimiento no encontrado.");
  res.status(204).end();
}

export default { list, create, remove, tags, createTag, updateTag, removeTag, listTransactions, createTransaction, removeTransaction };
