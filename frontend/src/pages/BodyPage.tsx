import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { chartColors } from '../components/chartTheme'
import LineChart from '../components/LineChart'
import RangeSelect from '../components/RangeSelect'
import StatCard from '../components/StatCard'
import { useStats } from '../hooks/useStats'
import { daysAgo, lastDays, shortDay } from '../lib/dates'
import { describePlan } from '../lib/goal'
import type { Goal, GoalPlan } from '../lib/goal'
import { withoutLeadingZeros } from '../lib/inputs'

type Summary = {
  profile: { height_cm: number, birth_date: string, sex: 'male' | 'female', activity_level: string } | null
  age: number | null
  weight_kg: number | null
  bmi: number | null
  bmi_category: 'underweight' | 'normal' | 'overweight' | 'obese' | null
  maintenance_calories: number | null
  goal: Goal | null
  plan: GoalPlan | null
  daily_target_calories: number | null
}
type WeightLog = { id_weight_log: number, weigh_date: string, weight_kg: number }
type WeightStats = { days: WeightLog[] }
const BMI_LABELS = { underweight: 'Bajo peso', normal: 'Normal', overweight: 'Sobrepeso', obese: 'Obesidad' }
const GOAL_RATES = [['0.25', 'Lento (0,25 kg por semana)'], ['0.5', 'Moderado (0,5 kg por semana)']] as const
const ACTIVITY_LEVELS = [
  ['sedentary', 'Sedentario (poco o nada de ejercicio)'],
  ['light', 'Ligero (1 a 3 días por semana)'],
  ['moderate', 'Moderado (3 a 5 días por semana)'],
  ['intense', 'Intenso (6 a 7 días por semana)'],
] as const

function BodyPage() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [height, setHeight] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [sex, setSex] = useState('male')
  const [activity, setActivity] = useState('light')
  const [weightDate, setWeightDate] = useState(() => daysAgo(0))
  const [weight, setWeight] = useState('')
  const [goalWeight, setGoalWeight] = useState('')
  const [goalRate, setGoalRate] = useState('0.5')
  const [editingWeight, setEditingWeight] = useState(false)
  const [days, setDays] = useState(30)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { stats, error: statsError } = useStats<WeightStats>('/body/weights', days, version)

  useEffect(() => {
    api<Summary>('/body').then((data) => {
      setSummary(data)
      if (data.profile) {
        setHeight(String(data.profile.height_cm))
        setBirthDate(data.profile.birth_date)
        setSex(data.profile.sex)
        setActivity(data.profile.activity_level)
      }
      setGoalWeight(data.goal ? String(data.goal.target_weight_kg) : '')
      setGoalRate(data.goal ? String(data.goal.weekly_rate_kg) : '0.5')
    }).catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar'))
  }, [version])

  async function submit(event: FormEvent, path: string, method: string, body: object, onDone: () => void) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api(path, { method, body: JSON.stringify(body) })
      onDone()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  function resetWeightForm() {
    setEditingWeight(false)
    setWeightDate(daysAgo(0))
    setWeight('')
  }

  function editWeight(log: WeightLog) {
    setEditingWeight(true)
    setWeightDate(log.weigh_date)
    setWeight(String(log.weight_kg))
    document.getElementById('weight-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function removeWeight(id: number) {
    if (!window.confirm('¿Eliminar este peso?')) return
    setError('')
    try {
      await api(`/body/weights/${id}`, { method: 'DELETE' })
      if (editingWeight) resetWeightForm()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  const byDate = new Map(stats?.days.map((day) => [day.weigh_date, day]))
  const points = lastDays(days).map((day) => ({ label: shortDay(day), value: byDate.get(day)?.weight_kg ?? null }))
  const hasGoal = summary?.goal != null
  const isMinor = summary?.age !== null && summary?.age !== undefined && summary.age < 18

  return (
    <div className="space-y-6">
      {(error || statsError) && <p className="error">{error || statsError}</p>}
      <div className="flex items-center justify-between gap-3">
        <h2 className="page-title">Cuerpo</h2>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <section className={`grid grid-cols-2 gap-2 sm:gap-4 ${summary?.plan ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        <StatCard label="Peso actual" value={summary?.weight_kg == null ? '—' : `${summary.weight_kg} kg`} />
        <StatCard label="IMC" value={summary?.bmi == null ? '—' : `${summary.bmi}${summary.bmi_category ? ` · ${BMI_LABELS[summary.bmi_category]}` : ''}`} />
        <StatCard label="Mantenimiento diario" value={summary?.maintenance_calories == null ? '—' : `≈ ${summary.maintenance_calories} kcal`} />
        {summary?.plan && <StatCard label="Objetivo diario" value={`≈ ${summary.plan.target_calories} kcal`} />}
      </section>
      {summary && !summary.profile && <p className="panel text-muted">Completa tu perfil y registra tu peso para calcular el IMC y las calorías que necesitas al día.</p>}
      {isMinor && <p className="panel text-muted">La categoría de IMC y la meta de calorías solo se calculan para mayores de 18 años.</p>}
      {summary?.maintenance_calories != null && <p className="text-sm text-muted">Estimación orientativa (fórmula de Mifflin-St Jeor por tu nivel de actividad): son las calorías para mantener tu peso. No reemplaza la opinión de un profesional de salud.</p>}
      <LineChart title="Peso" data={points} color={chartColors.chart} formatValue={(kg) => `${kg} kg`} />
      {summary?.profile && !isMinor && (
        <section className="panel space-y-4">
          <h2 className="text-lg font-semibold">Mi objetivo</h2>
          {summary.plan && summary.goal && summary.weight_kg !== null && summary.maintenance_calories !== null && <p className="text-sm">{describePlan(summary.plan, summary.goal, summary.weight_kg, summary.maintenance_calories)}</p>}
          {hasGoal && summary.plan === null && <p className="text-sm text-muted">Registra tu peso para calcular tu plan.</p>}
          <form onSubmit={(event) => submit(event, '/body/goal', 'PUT', { target_weight_kg: Number(goalWeight), weekly_rate_kg: Number(goalRate) }, () => undefined)} className="grid gap-4 md:grid-cols-2">
            <label className="field-label">Peso objetivo (kg)<input type="number" min="20" max="400" step="0.1" required value={goalWeight} onChange={(e) => setGoalWeight(withoutLeadingZeros(e.target.value))} /></label>
            <label className="field-label">Ritmo
              <select value={goalRate} onChange={(e) => setGoalRate(e.target.value)}>
                {GOAL_RATES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="flex gap-2 md:col-span-2">
              <button className="btn-primary" disabled={saving}>{hasGoal ? 'Actualizar objetivo' : 'Fijar objetivo'}</button>
              {hasGoal && <button type="button" className="btn-secondary" disabled={saving} onClick={(event) => submit(event, '/body/goal', 'DELETE', {}, () => undefined)}>Quitar objetivo</button>}
            </div>
          </form>
          <p className="text-sm text-muted">Es una estimación: el cuerpo no responde igual en todas las personas. Si en 3 o 4 semanas tu peso no avanza como esperas, ajusta con calma. Ante una condición de salud, consulta primero a un profesional.</p>
        </section>
      )}
      <section id="weight-form" className="panel scroll-mt-20">
        <h2 className="mb-4 text-lg font-semibold">{editingWeight ? 'Editar peso' : 'Registrar peso'}</h2>
        <form onSubmit={(event) => submit(event, '/body/weights', 'POST', { weigh_date: weightDate, weight_kg: Number(weight) }, resetWeightForm)} className="grid gap-4 md:grid-cols-2">
          <label className="field-label">Día<input type="date" required disabled={editingWeight} value={weightDate} onChange={(e) => setWeightDate(e.target.value)} /></label>
          <label className="field-label">Peso (kg)<input type="number" min="20" max="400" step="0.1" required value={weight} onChange={(e) => setWeight(withoutLeadingZeros(e.target.value))} /></label>
          <div className="flex gap-2 md:col-span-2">
            <button className="btn-primary" disabled={saving}>{editingWeight ? 'Actualizar peso' : 'Guardar peso'}</button>
            {editingWeight && <button type="button" className="btn-secondary" onClick={resetWeightForm}>Cancelar</button>}
          </div>
        </form>
      </section>
      <section className="panel">
        <h2 className="mb-4 text-lg font-semibold">Mi perfil</h2>
        <form onSubmit={(event) => submit(event, '/body/profile', 'PUT', { height_cm: Number(height), birth_date: birthDate, sex, activity_level: activity }, () => undefined)} className="grid gap-4 md:grid-cols-2">
          <label className="field-label">Altura (cm)<input type="number" min="100" max="250" step="1" required value={height} onChange={(e) => setHeight(withoutLeadingZeros(e.target.value))} /></label>
          <label className="field-label">Fecha de nacimiento<input type="date" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></label>
          <label className="field-label">Sexo (lo pide la fórmula)
            <select value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="male">Hombre</option>
              <option value="female">Mujer</option>
            </select>
          </label>
          <label className="field-label">Nivel de actividad
            <select value={activity} onChange={(e) => setActivity(e.target.value)}>
              {ACTIVITY_LEVELS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="md:col-span-2"><button className="btn-primary" disabled={saving}>Guardar perfil</button></div>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pesos registrados <span className="text-sm font-normal text-muted">({stats?.days.length ?? 0})</span></h2>
        {stats?.days.length === 0 && <div className="panel text-muted">Todavía no registras tu peso en este periodo.</div>}
        {stats?.days.toReversed().map((log) => (
          <article key={log.id_weight_log} className="panel flex items-center justify-between gap-3">
            <p><span className="font-medium">{log.weight_kg} kg</span> <span className="text-sm text-muted">· {new Date(`${log.weigh_date}T12:00:00`).toLocaleDateString('es-CL')}</span></p>
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => editWeight(log)}>Editar</button>
              <button className="btn-danger" onClick={() => removeWeight(log.id_weight_log)}>Eliminar</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

export default BodyPage
