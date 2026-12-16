export type Goal = { target_weight_kg: number, weekly_rate_kg: number }
export type GoalPlan = { type: 'lose' | 'gain' | 'maintain', daily_adjustment: number, target_calories: number, limited: boolean, weeks: number | null }

const number = (value: number) => value.toLocaleString('es-CL')

// Un solo texto para Cuerpo y Comidas, así no pueden decir cosas distintas
export function describePlan(plan: GoalPlan, goal: Goal, weightKg: number, maintenance: number): string {
  if (plan.type === 'maintain') return `Llegaste a tu peso objetivo (${number(goal.target_weight_kg)} kg): para mantenerlo, come cerca de tus ${number(maintenance)} kcal de mantenimiento.`
  const verb = plan.type === 'lose' ? 'Bajar' : 'Subir'
  const kind = plan.type === 'lose' ? 'déficit' : 'superávit'
  const rate = `${number(goal.weekly_rate_kg)} kg por semana`
  if (plan.daily_adjustment === 0) return `Con tus datos no es posible un déficit seguro para bajar de peso. Consulta a un profesional de salud antes de restringir calorías.`
  const weeks = plan.weeks === null ? '' : ` Tiempo estimado: ≈ ${number(plan.weeks)} semanas.`
  const limited = plan.limited ? ' Por seguridad se limitó el déficit, así que el avance será más lento que el ritmo elegido.' : ''
  return `${verb} de ${number(weightKg)} a ${number(goal.target_weight_kg)} kg a ${rate}: ${kind} de ${number(Math.abs(plan.daily_adjustment))} kcal sobre tu mantenimiento (${number(maintenance)} kcal).${weeks}${limited}`
}
