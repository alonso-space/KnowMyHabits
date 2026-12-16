import assert from "node:assert/strict";
import { test } from "node:test";
import { ageOn, bmiCategory, calcBmi, calcGoalPlan, calcMaintenanceCalories, calcNutrientTargets, referenceWeight } from "./bodyMetrics.ts";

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

test("metas de referencia: proteína según actividad y grasas según calorías", () => {
  const active = calcNutrientTargets({ calories: 2500, weight_kg: 70, height_cm: 175, activity_level: "intense" });
  assert.deepEqual(active.protein_g, { min: 98, max: 140 });
  assert.equal(active.saturated_fat_g, 28);
  assert.equal(active.trans_fat_g, 2.8);
  assert.equal(active.fiber_g, 25);
  assert.equal(active.sodium_mg, 2000);
  const sedentary = calcNutrientTargets({ calories: null, weight_kg: 70, height_cm: 175, activity_level: "sedentary" });
  assert.deepEqual(sedentary.protein_g, { min: 56, max: 84 });
  assert.equal(sedentary.basis_calories, 2000);
  assert.equal(calcNutrientTargets({ calories: 2000, weight_kg: null, height_cm: 175, activity_level: "light" }).protein_g, null);
});

test("con sobrepeso la proteína se calcula sobre un peso de referencia menor", () => {
  assert.equal(referenceWeight(70, 175), 70);
  const reference = referenceWeight(120, 175);
  assert.ok(reference > 76.6 && reference < 120);
  assert.equal(calcNutrientTargets({ calories: 2500, weight_kg: 120, height_cm: 175, activity_level: "moderate" }).protein_g?.min, Math.round(1.4 * reference));
});
