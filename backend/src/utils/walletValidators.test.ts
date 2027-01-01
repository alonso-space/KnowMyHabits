import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTransactionInput, parseWalletInput } from "./walletValidators.ts";

const expense = { kind: "expense", amount: 1500, transaction_date: "2026-12-22", tag_ids: [3, 3, 4] };

test("acepta un gasto con etiqueta y rechaza un tag_id mal formado", () => {
  assert.deepEqual(parseTransactionInput(expense).tag_ids, [3, 4]);
  assert.throws(() => parseTransactionInput({ ...expense, tag_ids: ["3"] }));
});

test("un ingreso nunca lleva etiqueta", () => {
  assert.deepEqual(parseTransactionInput({ ...expense, kind: "income" }).tag_ids, []);
});

test("rechaza montos, fechas y monedas inválidos", () => {
  for (const amount of [0, -1, 1.5, "100", 1e13]) {
    assert.throws(() => parseTransactionInput({ ...expense, amount }));
  }
  assert.throws(() => parseTransactionInput({ ...expense, transaction_date: "2026-02-31" }));
  assert.throws(() => parseWalletInput({ name: "Efectivo", currency: "XXX" }));
});
