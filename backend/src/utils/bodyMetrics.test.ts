import assert from "node:assert/strict";
import { test } from "node:test";
import { ageOn, bmiCategory, calcBmi, calcMaintenanceCalories } from "./bodyMetrics.ts";

test("la edad no suma el año hasta el cumpleaños", () => {
  assert.equal(ageOn("2000-12-09", "2026-12-08"), 25);
  assert.equal(ageOn("2000-12-09", "2026-12-09"), 26);
  assert.equal(ageOn("2000-01-01", "2026-12-08"), 26);
});

test("IMC con un decimal y categorías de la OMS", () => {
  assert.equal(calcBmi(70, 175), 22.9);
  assert.equal(bmiCategory(18.4), "underweight");
  assert.equal(bmiCategory(18.5), "normal");
  assert.equal(bmiCategory(25), "overweight");
  assert.equal(bmiCategory(30), "obese");
});

test("mantenimiento: Mifflin-St Jeor por el factor de actividad", () => {
  const base = { weight_kg: 80, height_cm: 180, age: 30, activity_level: "moderate" } as const;
  assert.equal(calcMaintenanceCalories({ ...base, sex: "male" }), 2759);
  assert.equal(calcMaintenanceCalories({ ...base, sex: "female" }), 2502);
});
