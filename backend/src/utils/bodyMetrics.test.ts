import assert from "node:assert/strict";
import { test } from "node:test";
import { ageOn, bmiCategory, calcBmi, calcGoalPlan, calcMaintenanceCalories } from "./bodyMetrics.ts";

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

const plan = { maintenance_calories: 2650, sex: "male", weight_kg: 80, target_weight_kg: 74, weekly_rate_kg: 0.5 } as const;

test("objetivo de bajar: déficit según el ritmo y semanas estimadas", () => {
  assert.deepEqual(calcGoalPlan(plan), { type: "lose", daily_adjustment: -550, target_calories: 2100, limited: false, weeks: 12 });
});

test("objetivo de subir: superávit según el ritmo", () => {
  const result = calcGoalPlan({ ...plan, target_weight_kg: 83, weekly_rate_kg: 0.25 });
  assert.deepEqual(result, { type: "gain", daily_adjustment: 275, target_calories: 2925, limited: false, weeks: 12 });
});

test("el déficit nunca supera el 25 % del mantenimiento ni baja del piso", () => {
  const capped = calcGoalPlan({ ...plan, maintenance_calories: 2000 });
  assert.equal(capped.daily_adjustment, -500);
  assert.equal(capped.limited, true);
  const floored = calcGoalPlan({ ...plan, maintenance_calories: 1900 });
  assert.equal(floored.target_calories, 1500);
  const underFloor = calcGoalPlan({ ...plan, sex: "female", maintenance_calories: 1100 });
  assert.equal(underFloor.target_calories, 1100);
  assert.equal(underFloor.weeks, null);
});

test("a menos de 300 g del objetivo se considera alcanzado", () => {
  assert.deepEqual(calcGoalPlan({ ...plan, target_weight_kg: 79.8 }), { type: "maintain", daily_adjustment: 0, target_calories: 2650, limited: false, weeks: 0 });
});
