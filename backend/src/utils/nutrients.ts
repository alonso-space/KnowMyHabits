// Nutrientes que cada comida registrada guarda además de calorías y proteína. NULL = sin dato:
// el alimento no lo declaraba o la comida se anotó a mano
export const NUTRIENT_KEYS = [
  "fat_g",
  "saturated_fat_g",
  "monounsaturated_fat_g",
  "polyunsaturated_fat_g",
  "trans_fat_g",
  "cholesterol_mg",
  "carbs_g",
  "sugars_g",
  "fiber_g",
  "sodium_mg",
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type NutrientValues = Record<NutrientKey, number | null>;

// Fragmentos de SQL armados solo con las constantes de arriba, sin datos del usuario
export const NUTRIENT_COLUMNS = NUTRIENT_KEYS.join(", ");
export const NUTRIENT_SELECT = NUTRIENT_KEYS.map((key) => `${key}::float8 AS ${key}`).join(", ");
