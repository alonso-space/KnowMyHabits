import { HttpError } from "./httpError.ts";
import { isValidDate, parseText } from "./validators.ts";

const CURRENCIES = ["CLP", "USD", "EUR"];
const MAX_AMOUNT = 1_000_000_000_000;
const MAX_TAGS = 10;

export type WalletInput = { name: string; currency: string };

export type TagInput = { name: string; color: string };

export type TransactionInput = {
  kind: "income" | "expense";
  amount: number;
  transaction_date: string;
  description: string;
  tag_ids: number[];
};

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo debe ser un objeto JSON.");
  }
  return body as Record<string, unknown>;
}

export function parseWalletInput(body: unknown): WalletInput {
  const { name, currency } = asObject(body);
  if (typeof currency !== "string" || !CURRENCIES.includes(currency)) {
    throw new HttpError(400, `currency debe ser una de: ${CURRENCIES.join(", ")}.`);
  }
  return { name: parseText(name, "name", 60, true), currency };
}

export function parseTagInput(body: unknown): TagInput {
  const { name, color } = asObject(body);
  if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) {
    throw new HttpError(400, "color debe tener el formato #RRGGBB.");
  }
  return { name: parseText(name, "name", 30, true), color: color.toLowerCase() };
}

export function parseTransactionInput(body: unknown): TransactionInput {
  const { kind, amount, transaction_date, description, tag_ids = [] } = asObject(body);
  if (kind !== "income" && kind !== "expense") {
    throw new HttpError(400, "kind debe ser income o expense.");
  }
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) {
    throw new HttpError(400, "El monto debe ser un entero positivo dentro del límite.");
  }
  if (!isValidDate(transaction_date)) {
    throw new HttpError(400, "transaction_date inválida: usa el formato AAAA-MM-DD.");
  }
  const isId = (id: unknown) => typeof id === "number" && Number.isInteger(id) && id >= 1 && id <= 999_999_999;
  if (!Array.isArray(tag_ids) || tag_ids.length > MAX_TAGS || !tag_ids.every(isId)) {
    throw new HttpError(400, `tag_ids debe ser una lista de hasta ${MAX_TAGS} etiquetas.`);
  }
  return {
    kind,
    amount,
    transaction_date,
    description: parseText(description, "description", 100, false),
    // Sin repetidas: cada etiqueta cuenta una sola vez por gasto
    tag_ids: kind === "expense" ? [...new Set<number>(tag_ids)] : [],
  };
}
