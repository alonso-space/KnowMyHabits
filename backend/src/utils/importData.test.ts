import assert from "node:assert/strict";
import { test } from "node:test";
import { parseImportData } from "./importData.ts";

const emptyFile = {
  format_version: 1,
  user: null,
  workouts: [],
  sleep_logs: [],
  streaks: [],
  streak_checkins: [],
  foods: [],
  food_images: [],
  meals: [],
  meal_entries: [],
  body_profile: null,
  weight_logs: [],
  meal_presets: [],
  meal_preset_items: [],
};

test("acepta un archivo vacío y uno sin format_version", () => {
  assert.equal(parseImportData(emptyFile).workouts.length, 0);
  assert.equal(parseImportData({ ...emptyFile, format_version: undefined }).meals.length, 0);
});

test("rechaza otra versión o un archivo incompleto", () => {
  assert.throws(() => parseImportData({ ...emptyFile, format_version: 2 }));
  assert.throws(() => parseImportData({ ...emptyFile, workouts: undefined }));
  assert.throws(() => parseImportData([]));
});

test("indica la fila que falla", () => {
  const workouts = [{ workout_date: "2026-02-31", duration_minutes: 30, intensity: 3 }];
  assert.throws(() => parseImportData({ ...emptyFile, workouts }), /workouts\[0\]/);
});

test("rechaza referencias a filas que no vienen en el archivo", () => {
  const streak_checkins = [{ streak_id: 7, checkin_date: "2026-12-01" }];
  assert.throws(() => parseImportData({ ...emptyFile, streak_checkins }), /streak_checkins/);
});
