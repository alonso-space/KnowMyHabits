import assert from "node:assert/strict";
import { test } from "node:test";
import { parseImportData } from "./importData.ts";
import { parseWorkoutInput } from "./validators.ts";

const workout = { workout_date: "2026-12-01", duration_minutes: 30, intensity: "Moderado" };

test("acepta los cuatro tipos de ejercicio, combinados o ninguno", () => {
  assert.deepEqual(parseWorkoutInput(workout).exercise_types, []);
  assert.deepEqual(parseWorkoutInput({ ...workout, exercise_types: ["Fuerza", "Equilibrio"] }).exercise_types, ["Fuerza", "Equilibrio"]);
});

test("Cardio y Resistencia se fusionan con Aeróbico y Fuerza sin duplicar", () => {
  assert.deepEqual(parseWorkoutInput({ ...workout, exercise_types: ["Cardio"] }).exercise_types, ["Aeróbico"]);
  assert.deepEqual(parseWorkoutInput({ ...workout, exercise_types: ["Aeróbico", "Cardio"] }).exercise_types, ["Aeróbico"]);
  assert.deepEqual(parseWorkoutInput({ ...workout, exercise_types: ["Aeróbico", "Cardio", "Fuerza", "Resistencia", "Flexibilidad", "Equilibrio"] }).exercise_types, ["Aeróbico", "Fuerza", "Flexibilidad", "Equilibrio"]);
});

test("rechaza tipos desconocidos, repetidos o que no son una lista", () => {
  assert.throws(() => parseWorkoutInput({ ...workout, exercise_types: ["Yoga"] }), { status: 400 });
  assert.throws(() => parseWorkoutInput({ ...workout, exercise_types: ["Fuerza", "Fuerza"] }), { status: 400 });
  assert.throws(() => parseWorkoutInput({ ...workout, exercise_types: "Fuerza" }), { status: 400 });
  assert.throws(() => parseWorkoutInput({ ...workout, exercise_types: [5] }), { status: 400 });
  assert.throws(() => parseWorkoutInput({ ...workout, exercise_types: ["constructor"] }), { status: 400 });
});

test("los archivos exportados antes entran con los tipos fusionados", () => {
  const file = {
    format_version: 1, user: null, workouts: [{ ...workout, exercise_types: ["Cardio", "Resistencia"] }], sleep_logs: [], streaks: [], streak_checkins: [],
    foods: [], food_images: [], meals: [], meal_entries: [], body_profile: null, weight_logs: [], meal_presets: [], meal_preset_items: [],
  };
  assert.deepEqual(parseImportData(file).workouts[0].exercise_types, ["Aeróbico", "Fuerza"]);
});
