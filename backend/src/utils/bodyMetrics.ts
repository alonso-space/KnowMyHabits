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

// Un kilo de grasa corporal equivale a unas 7700 kcal: valor de referencia, no una medida exacta
const KCAL_PER_KG = 7700;
// Ritmos permitidos en kg por semana: lentos y sostenibles
export const GOAL_RATES = [0.25, 0.5] as const;
export const MIN_GOAL_BMI = 18.5;
// Por debajo de esto no se recomienda comer sin supervisión de un profesional
const MIN_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 };
const MAX_DEFICIT_SHARE = 0.25;
// Más cerca que esto del objetivo ya se considera alcanzado: el peso diario varía más que eso
const REACHED_TOLERANCE_KG = 0.3;

export type GoalType = "lose" | "gain" | "maintain";
export type GoalPlan = {
  type: GoalType;
  // Negativo en déficit, positivo en superávit
  daily_adjustment: number;
  target_calories: number;
  // Verdadero si hubo que recortar el déficit por seguridad
  limited: boolean;
  weeks: number | null;
};

export function calcGoalPlan(input: { maintenance_calories: number; sex: Sex; weight_kg: number; target_weight_kg: number; weekly_rate_kg: number }): GoalPlan {
  const { maintenance_calories: maintenance, weekly_rate_kg: rate } = input;
  const difference = input.target_weight_kg - input.weight_kg;
  if (Math.abs(difference) < REACHED_TOLERANCE_KG) {
    return { type: "maintain", daily_adjustment: 0, target_calories: maintenance, limited: false, weeks: 0 };
  }
  const wanted = Math.round((rate * KCAL_PER_KG) / 7);
  if (difference > 0) {
    const weeks = Math.ceil(difference / rate);
    return { type: "gain", daily_adjustment: wanted, target_calories: maintenance + wanted, limited: false, weeks };
  }
  // Si el mantenimiento ya está bajo el piso, no se recomienda comer menos que eso
  const floor = Math.min(MIN_CALORIES[input.sex], maintenance);
  const adjustment = Math.min(wanted, Math.round(maintenance * MAX_DEFICIT_SHARE), maintenance - floor);
  const realRate = (adjustment * 7) / KCAL_PER_KG;
  const weeks = adjustment > 0 ? Math.ceil(-difference / realRate) : null;
  return { type: "lose", daily_adjustment: -adjustment, target_calories: maintenance - adjustment, limited: adjustment < wanted, weeks };
}

// Metas diarias de referencia para adultos sanos (OMS): fibra desde 25 g, sodio bajo 2 g, grasa saturada bajo
// el 10 % de las calorías y grasa trans bajo el 1 %. La proteína sigue la actividad: 0,8 g/kg es el mínimo para
// no perder músculo y quien entrena se mueve en 1,4 a 2,0 g/kg
const REFERENCE_CALORIES = 2000;
const PROTEIN_PER_KG: Record<ActivityLevel, readonly [number, number]> = {
  sedentary: [0.8, 1.2],
  light: [0.8, 1.2],
  moderate: [1.4, 2.0],
  intense: [1.4, 2.0],
};

export type NutrientTargets = {
  protein_g: { min: number; max: number } | null;
  fiber_g: number;
  sodium_mg: number;
  saturated_fat_g: number;
  trans_fat_g: number;
  // Calorías sobre las que se calcularon las grasas
  basis_calories: number;
};

// Con sobrepeso la proteína no se calcula sobre todo el peso, sino sobre el de un IMC 25 más un cuarto del exceso
export function referenceWeight(weight_kg: number, height_cm: number): number {
  const healthy = 25 * (height_cm / 100) ** 2;
  return weight_kg > healthy ? healthy + 0.25 * (weight_kg - healthy) : weight_kg;
}

export function calcNutrientTargets(input: { calories: number | null; weight_kg: number | null; height_cm: number; activity_level: ActivityLevel }): NutrientTargets {
  const basis_calories = input.calories ?? REFERENCE_CALORIES;
  const [low, high] = PROTEIN_PER_KG[input.activity_level];
  const weight = input.weight_kg === null ? null : referenceWeight(input.weight_kg, input.height_cm);
  return {
    protein_g: weight === null ? null : { min: Math.round(low * weight), max: Math.round(high * weight) },
    fiber_g: 25,
    sodium_mg: 2000,
    saturated_fat_g: Math.round((basis_calories * 0.1) / 9),
    trans_fat_g: Math.round(((basis_calories * 0.01) / 9) * 10) / 10,
    basis_calories,
  };
}
