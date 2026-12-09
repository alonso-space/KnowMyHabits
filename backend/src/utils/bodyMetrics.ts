export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "intense";
export type BmiCategory = "underweight" | "normal" | "overweight" | "obese";

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, intense: 1.725 };

// Edad cumplida en la fecha `today`; ambas en formato AAAA-MM-DD
export function ageOn(birth_date: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth_date.slice(0, 4));
  return birth_date.slice(5) > today.slice(5) ? years - 1 : years;
}

export function calcBmi(weight_kg: number, height_cm: number): number {
  const meters = height_cm / 100;
  return Math.round((weight_kg / (meters * meters)) * 10) / 10;
}

// Cortes de la OMS para adultos
export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return "underweight";
  if (bmi < 25) return "normal";
  if (bmi < 30) return "overweight";
  return "obese";
}

// Mifflin-St Jeor (metabolismo basal) por el factor de actividad: calorías para mantener el peso
export function calcMaintenanceCalories(input: { weight_kg: number; height_cm: number; age: number; sex: Sex; activity_level: ActivityLevel }): number {
  const base = 10 * input.weight_kg + 6.25 * input.height_cm - 5 * input.age + (input.sex === "male" ? 5 : -161);
  return Math.round(base * ACTIVITY_FACTORS[input.activity_level]);
}
