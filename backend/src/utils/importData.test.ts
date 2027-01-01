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
  assert.throws(() => parseImportData({ ...emptyFile, format_version: 5 }));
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

test("el objetivo de peso viaja con el perfil y los archivos antiguos siguen valiendo", () => {
  const profile = { height_cm: 175, birth_date: "2000-01-01", sex: "male", activity_level: "light" };
  const withGoal = parseImportData({ ...emptyFile, body_profile: { ...profile, goal_weight_kg: 70, goal_rate_kg_week: 0.5 } });
  assert.equal(withGoal.body_profile?.goal_weight_kg, 70);
  const old = parseImportData({ ...emptyFile, body_profile: profile });
  assert.equal(old.body_profile?.goal_rate_kg_week, null);
  assert.throws(() => parseImportData({ ...emptyFile, body_profile: { ...profile, goal_weight_kg: 50, goal_rate_kg_week: 0.5 } }), /body_profile/);
});

test("los alimentos de archivos antiguos entran con los nutrientes opcionales sin declarar", () => {
  const old = { id_food: 1, name: "Yogurt", serving_size: 125, serving_unit: "g", calories: 90, protein_g: 4.5 };
  const [oldFood] = parseImportData({ ...emptyFile, foods: [old] }).foods;
  assert.equal(oldFood.fiber_g, null);
  const [newFood] = parseImportData({ ...emptyFile, foods: [{ ...old, fiber_g: 3.5, trans_fat_g: 0 }] }).foods;
  assert.equal(newFood.fiber_g, 3.5);
  assert.equal(newFood.trans_fat_g, 0);
});

test("los nutrientes de cada comida viajan en el archivo y los antiguos quedan sin dato", () => {
  const foods = [{ id_food: 1, name: "pan", serving_size: 100, serving_unit: "g", servings_per_pack: null, calories: 260, protein_g: 8, fat_g: 3, saturated_fat_g: 1, carbs_g: 50, sugars_g: 4, sodium_mg: 500 }];
  const meals = [{ id_meal: 1, meal_date: "2026-12-01", name: "once" }];
  const entry = { meal_id: 1, food_id: 1, meal_date: "2026-12-01", name: "pan", servings: 1, calories: 260, protein_g: 8 };
  const withData = parseImportData({ ...emptyFile, foods, meals, meal_entries: [{ ...entry, fiber_g: 5, sodium_mg: 500 }] });
  assert.equal(withData.meal_entries[0].fiber_g, 5);
  assert.equal(withData.meal_entries[0].trans_fat_g, null);
  const old = parseImportData({ ...emptyFile, foods, meals, meal_entries: [entry] });
  assert.equal(old.meal_entries[0].fiber_g, null);
  assert.throws(() => parseImportData({ ...emptyFile, foods, meals, meal_entries: [{ ...entry, fiber_g: -1 }] }), /fuera del rango/);
});

test("las wallets viajan en la versión 2 y un archivo antiguo no las toca", () => {
  assert.equal(parseImportData(emptyFile).wallets, null);
  const v2 = { ...emptyFile, format_version: 2, wallets: [{ id_wallet: 9, name: "Efectivo", currency: "CLP" }], transactions: [] };
  assert.equal(parseImportData(v2).wallets?.[0].old_id, 9);
  const movement = { wallet_id: 1, kind: "expense", amount: 500, transaction_date: "2026-12-22" };
  assert.throws(() => parseImportData({ ...v2, transactions: [movement] }), /transactions/);
  assert.throws(() => parseImportData({ ...v2, wallets: undefined }), /wallets/);
});

test("las etiquetas de texto de la versión 2 pasan a la tabla", () => {
  const wallets = [{ id_wallet: 1, name: "Efectivo", currency: "CLP" }];
  const movement = { wallet_id: 1, kind: "expense", amount: 500, transaction_date: "2026-12-22" };
  const data = parseImportData({ ...emptyFile, format_version: 2, wallets, transactions: [{ ...movement, tag: "Comida" }, { ...movement, tag: "comida" }] });
  assert.equal(data.tags.length, 1);
  assert.deepEqual(data.transactions.map((row) => row.tag_ids), [[1], [1]]);
  assert.throws(() => parseImportData({ ...emptyFile, format_version: 3, wallets, tags: [], transactions: [{ ...movement, tag_id: 8 }] }), /tags/);
  assert.throws(() => parseImportData({ ...emptyFile, format_version: 4, wallets, tags: [], transactions: [{ ...movement, tag_ids: [8] }] }), /tags/);
});
