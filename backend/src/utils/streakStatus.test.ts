import assert from "node:assert/strict";
import { test } from "node:test";
import { computeStreakStatus } from "./streakStatus.ts";

test("sin check-ins la racha está apagada", () => {
  assert.deepEqual(computeStreakStatus([], "2026-12-06", null), { is_lit: false, days: 0, checked_today: false });
});

test("cuenta días consecutivos hasta hoy", () => {
  const status = computeStreakStatus(["2026-12-04", "2026-12-05", "2026-12-06"], "2026-12-06", null);
  assert.deepEqual(status, { is_lit: true, days: 3, checked_today: true });
});

test("sigue encendida si el último check-in fue ayer", () => {
  const status = computeStreakStatus(["2026-12-04", "2026-12-05"], "2026-12-06", null);
  assert.deepEqual(status, { is_lit: true, days: 2, checked_today: false });
});

test("se apaga sola si pasó más de un día", () => {
  const status = computeStreakStatus(["2026-12-01", "2026-12-02", "2026-12-03"], "2026-12-06", null);
  assert.deepEqual(status, { is_lit: false, days: 0, checked_today: false });
});

test("un hueco corta la cuenta", () => {
  const status = computeStreakStatus(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06"], "2026-12-06", null);
  assert.equal(status.days, 2);
});

test("tras apagarla a mano solo cuentan los check-ins posteriores", () => {
  const dates = ["2026-12-04", "2026-12-05", "2026-12-06"];
  assert.equal(computeStreakStatus(dates, "2026-12-06", "2026-12-06").is_lit, false);
  assert.deepEqual(computeStreakStatus(dates, "2026-12-06", "2026-12-05"), { is_lit: true, days: 1, checked_today: true });
});

test("cruza fin de mes y de año", () => {
  const status = computeStreakStatus(["2026-12-31", "2027-01-01"], "2027-01-01", null);
  assert.equal(status.days, 2);
});
