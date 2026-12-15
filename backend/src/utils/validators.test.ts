import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBodyProfileInput, parseFoodInput, parseMealInput, parsePresetApplyInput, parsePresetInput, parseRoleInput, parseWeightLogInput } from "./validators.ts";

const food = { name: "Yogurt", serving_size: 125, serving_unit: "g", calories: 90, protein_g: 4.5 };

test("un alimento sin los demás nutrientes los deja en 0 y sin porciones por envase", () => {
  const parsed = parseFoodInput(food);
  assert.equal(parsed.sodium_mg, 0);
  assert.equal(parsed.servings_per_pack, null);
});

test("rechaza unidad inválida, calorías negativas y números como texto", () => {
  assert.throws(() => parseFoodInput({ ...food, serving_unit: "kg" }), { status: 400 });
  assert.throws(() => parseFoodInput({ ...food, calories: -1 }), { status: 400 });
  assert.throws(() => parseFoodInput({ ...food, protein_g: "4" }), { status: 400 });
});

test("una comida pide nombre y entre 1 y 30 alimentos", () => {
  const item = { food_id: 3, servings: 1 };
  assert.throws(() => parseMealInput({ meal_date: "2026-12-08", items: [item] }), { status: 400 });
  assert.throws(() => parseMealInput({ meal_date: "2026-12-08", name: "Desayuno", items: [] }), { status: 400 });
  assert.throws(() => parseMealInput({ meal_date: "2026-12-08", name: "Desayuno", items: "pan" }), { status: 400 });
  assert.throws(() => parseMealInput({ meal_date: "2026-12-08", name: "Desayuno", items: Array(31).fill(item) }), { status: 400 });
});

test("con food_id cada alimento pide porciones; sin food_id pide nombre y calorías", () => {
  const meal = (items: unknown[]) => parseMealInput({ meal_date: "2026-12-08", name: " Desayuno ", items });
  assert.deepEqual(meal([{ food_id: 3, servings: 1.256 }, { food_id: 4, servings: 0.5 }]), { meal_date: "2026-12-08", name: "Desayuno", items: [{ food_id: 3, servings: 1.26 }, { food_id: 4, servings: 0.5 }] });
  assert.throws(() => meal([{ food_id: 3 }]), { status: 400 });
  assert.throws(() => meal([{ food_id: 3, servings: 0 }]), { status: 400 });
  assert.throws(() => meal([{ name: "Pan" }]), { status: 400 });
  assert.throws(() => meal(["pan"]), { status: 400 });
  assert.deepEqual(meal([{ name: "Pan", calories: 250 }]).items, [{ name: "Pan", calories: 250, protein_g: 0 }]);
});

test("el perfil corporal valida altura, fecha, sexo y nivel de actividad", () => {
  const profile = { height_cm: 175, birth_date: "2000-05-10", sex: "male", activity_level: "light" };
  assert.deepEqual(parseBodyProfileInput(profile), profile);
  assert.throws(() => parseBodyProfileInput({ ...profile, height_cm: 99 }), { status: 400 });
  assert.throws(() => parseBodyProfileInput({ ...profile, height_cm: 175.5 }), { status: 400 });
  assert.throws(() => parseBodyProfileInput({ ...profile, birth_date: "2999-01-01" }), { status: 400 });
  assert.throws(() => parseBodyProfileInput({ ...profile, sex: "other" }), { status: 400 });
  assert.throws(() => parseBodyProfileInput({ ...profile, activity_level: "toString" }), { status: 400 });
});

test("el peso se redondea a 1 decimal y no admite fechas futuras", () => {
  assert.deepEqual(parseWeightLogInput({ weigh_date: "2026-12-08", weight_kg: 70.26 }), { weigh_date: "2026-12-08", weight_kg: 70.3 });
  assert.throws(() => parseWeightLogInput({ weigh_date: "2026-12-08", weight_kg: 19.9 }), { status: 400 });
  assert.throws(() => parseWeightLogInput({ weigh_date: "2026-12-08", weight_kg: "70" }), { status: 400 });
  assert.throws(() => parseWeightLogInput({ weigh_date: "2999-01-01", weight_kg: 70 }), { status: 400 });
});

test("un preset solo admite alimentos del catálogo, con nombre y entre 1 y 30 alimentos", () => {
  const item = { food_id: 3, servings: 0.5 };
  assert.deepEqual(parsePresetInput({ name: " Desayuno ", items: [item, { food_id: 4, servings: 2.256 }] }), { name: "Desayuno", items: [item, { food_id: 4, servings: 2.26 }] });
  assert.throws(() => parsePresetInput({ items: [item] }), { status: 400 });
  assert.throws(() => parsePresetInput({ name: "Desayuno", items: [] }), { status: 400 });
  assert.throws(() => parsePresetInput({ name: "Desayuno", items: [{ name: "Pan", calories: 250 }] }), { status: 400 });
  assert.throws(() => parsePresetInput({ name: "Desayuno", items: ["pan"] }), { status: 400 });
  assert.throws(() => parsePresetInput({ name: "Desayuno", items: Array(31).fill(item) }), { status: 400 });
});

test("aplicar un preset pide una fecha válida", () => {
  assert.equal(parsePresetApplyInput({ meal_date: "2026-12-08" }), "2026-12-08");
  assert.throws(() => parsePresetApplyInput({ meal_date: "2026-02-31" }), { status: 400 });
  assert.throws(() => parsePresetApplyInput({}), { status: 400 });
});

test("el rol asignable es admin o member: owner no se puede asignar", () => {
  assert.deepEqual(parseRoleInput({ role: "admin", trusted: true }), { role: "admin", trusted: true });
  assert.deepEqual(parseRoleInput({ role: "admin" }), { role: "admin", trusted: false });
  assert.throws(() => parseRoleInput({ role: "owner" }), { status: 400 });
  assert.throws(() => parseRoleInput({ role: "ADMIN" }), { status: 400 });
  assert.throws(() => parseRoleInput({}), { status: 400 });
  assert.throws(() => parseRoleInput(["admin"]), { status: 400 });
  assert.throws(() => parseRoleInput(null), { status: 400 });
});

test("trusted solo vale en admins y debe ser booleano", () => {
  assert.deepEqual(parseRoleInput({ role: "member", trusted: true }), { role: "member", trusted: false });
  assert.throws(() => parseRoleInput({ role: "admin", trusted: "true" }), { status: 400 });
});
