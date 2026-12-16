export type NutrientKey = 'fat_g' | 'saturated_fat_g' | 'monounsaturated_fat_g' | 'polyunsaturated_fat_g' | 'trans_fat_g' | 'cholesterol_mg' | 'carbs_g' | 'sugars_g' | 'fiber_g' | 'sodium_mg'
export type EntryNutrients = { protein_g: number } & Partial<Record<NutrientKey, number | null>>
export type NutrientTargets = {
  protein_g: { min: number, max: number } | null
  fiber_g: number
  sodium_mg: number
  saturated_fat_g: number
  trans_fat_g: number
  basis_calories: number
}
// known: alimentos que declaran el dato; count: alimentos del día
export type NutrientTotal = { value: number, known: number, count: number }

export function totalOf(entries: EntryNutrients[], key: 'protein_g' | NutrientKey): NutrientTotal {
  const known = entries.filter((entry) => entry[key] != null)
  const value = known.reduce((sum, entry) => sum + (entry[key] ?? 0), 0)
  return { value: Math.round(value * 10) / 10, known: known.length, count: entries.length }
}
