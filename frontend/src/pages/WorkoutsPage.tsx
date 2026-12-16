import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import BarChart from '../components/BarChart'
import { categoryColors, chartColors } from '../components/chartTheme'
import PieChart from '../components/PieChart'
import RangeSelect from '../components/RangeSelect'
import StatCard from '../components/StatCard'
import { useStats } from '../hooks/useStats'
import { daysAgo, lastDays, shortDay } from '../lib/dates'
import { withoutLeadingZeros } from '../lib/inputs'

const EXERCISE_TYPES = ['Aeróbico', 'Fuerza', 'Flexibilidad', 'Equilibrio'] as const

type Workout = {
  id_workout: number
  workout_date: string
  duration_minutes: number
  notes: string
  intensity: "Nada" | "Ligero" | "Moderado" | "Pesado"
  exercise_types: string[]
}
// La duración se guarda como texto (se puede borrar el campo, sin 0 pegado delante) y se convierte al enviar
type WorkoutForm = Omit<Workout, 'id_workout' | 'duration_minutes'> & { duration_minutes: string }
type WorkoutStats = {
  sessions: number
  active_days: number
  total_minutes: number
  avg_minutes_per_session: number | null
  days: { workout_date: string, total_minutes: number }[]
  types: { exercise_type: string | null, sessions: number, minutes: number }[]
}

const newForm = (): WorkoutForm => ({ workout_date: daysAgo(0), duration_minutes: '15', notes: '', intensity: 'Moderado', exercise_types: [] })

function WorkoutsPage() {
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [form, setForm] = useState<WorkoutForm>(newForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [days, setDays] = useState(14)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [measure, setMeasure] = useState<'minutes' | 'sessions'>('minutes')
  const { stats, error: statsError } = useStats<WorkoutStats>('/workouts', days, version)

  useEffect(() => {
    api<Workout[]>('/workouts').then(setWorkouts).catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar'))
  }, [version])

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const path = editingId === null ? '/workouts' : `/workouts/${editingId}`
      await api(path, { method: editingId === null ? 'POST' : 'PUT', body: JSON.stringify({ ...form, duration_minutes: Number(form.duration_minutes) }) })
      setForm(newForm())
      setEditingId(null)
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  function edit(workout: Workout) {
    setEditingId(workout.id_workout)
    setForm({ workout_date: workout.workout_date.slice(0, 10), duration_minutes: String(workout.duration_minutes), notes: workout.notes, intensity: workout.intensity, exercise_types: workout.exercise_types ?? [] })
  }

  async function remove(id: number) {
    if (!window.confirm('¿Eliminar este entrenamiento?')) return
    setError('')
    try {
      await api(`/workouts/${id}`, { method: 'DELETE' })
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  const byDate = new Map(stats?.days.map((day) => [day.workout_date, day]))
  const points = lastDays(days).map((date) => ({ label: shortDay(date), value: byDate.get(date)?.total_minutes ?? 0 }))
  const slices = (stats?.types ?? [])
    .map((item) => ({
      label: item.exercise_type ?? 'Sin tipo',
      value: item[measure],
      // Cada tipo conserva su color en cualquier periodo; las sesiones sin tipo van en gris
      color: item.exercise_type === null ? chartColors.muted : categoryColors[EXERCISE_TYPES.indexOf(item.exercise_type as (typeof EXERCISE_TYPES)[number]) % categoryColors.length],
    }))
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value)
  const averagePerActiveDay = stats && stats.active_days > 0 ? Math.round(stats.total_minutes / stats.active_days) : null

  return (
    <div className="space-y-6">
      {(error || statsError) && <p className="error">{error || statsError}</p>}
      <div className="flex items-center justify-between gap-3">
        <h2 className="page-title">Entrenamientos</h2>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <section className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Días activos" value={stats ? `${stats.active_days} de ${days}` : '—'} />
        <StatCard label="Minutos totales" value={stats ? String(stats.total_minutes) : '—'} />
        <StatCard label="Promedio por sesión" value={stats?.avg_minutes_per_session ? `${stats.avg_minutes_per_session} min` : '—'} />
      </section>
      <BarChart title="Minutos entrenados por día" data={points} color={chartColors.chart} formatValue={(minutes) => `${minutes} min`} average={averagePerActiveDay} averageLabel="Prom. día activo" />
      <PieChart
        title="Tipos de ejercicio"
        data={slices}
        formatValue={(value) => measure === 'minutes' ? `${value} min` : `${value} ${value === 1 ? 'sesión' : 'sesiones'}`}
        emptyText="Sin entrenamientos en este periodo."
        note={measure === 'minutes' ? 'Los minutos de una sesión con varios tipos se reparten en partes iguales.' : 'Una sesión con varios tipos cuenta una vez en cada uno.'}
        action={<select aria-label="Medir por" className="w-auto!" value={measure} onChange={(e) => setMeasure(e.target.value as 'minutes' | 'sessions')}><option value="minutes">Por minutos</option><option value="sessions">Por sesiones</option></select>}
      />
      <section className="panel">
        <h2 className="mb-4 text-lg font-semibold">{editingId === null ? 'Registrar entrenamiento' : 'Editar entrenamiento'}</h2>
        <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          <label className="field-label">Fecha<input type="date" required value={form.workout_date} onChange={(e) => setForm({ ...form, workout_date: e.target.value })} /></label>
          <label className="field-label">Duración (minutos)<input type="number" min="1" max="1440" required value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: withoutLeadingZeros(e.target.value) })} /></label>
          <label className="field-label">Intensidad
            <select value={form.intensity} onChange={(e) => setForm({ ...form, intensity: e.target.value as WorkoutForm['intensity'] })}>
              {(['Nada', 'Ligero', 'Moderado', 'Pesado'] as const).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <fieldset className="field-label md:col-span-2">
            <legend>Tipo de ejercicio</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EXERCISE_TYPES.map((type) => (
                <label key={type} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 font-normal transition hover:border-accent has-checked:border-accent has-checked:bg-accent/10">
                  <input type="checkbox" className="size-4 min-h-0 shrink-0 p-0" checked={form.exercise_types.includes(type)} onChange={(e) => setForm({ ...form, exercise_types: e.target.checked ? [...form.exercise_types, type] : form.exercise_types.filter((item) => item !== type) })} />
                  {type}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field-label md:col-span-2">Notas<textarea rows={3} maxLength={200} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="flex gap-2 md:col-span-2">
            <button className="btn-primary" disabled={saving}>{editingId === null ? 'Guardar' : 'Actualizar'}</button>
            {editingId !== null && <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(newForm()) }}>Cancelar</button>}
          </div>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tus registros <span className="text-sm font-normal text-muted">({workouts.length})</span></h2>
        {workouts.length === 0 && <div className="panel text-muted">Todavía no tienes entrenamientos registrados.</div>}
        {workouts.map((workout) => (
          <article key={workout.id_workout} className="panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h3 className="font-medium">{new Date(`${workout.workout_date.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CL')}</h3>
              <p className="text-sm text-muted">{workout.duration_minutes} min · {workout.intensity}{workout.exercise_types?.length ? ` · ${workout.exercise_types.join(', ')}` : ''}</p>
              {workout.notes && <p className="text-sm whitespace-pre-wrap">{workout.notes}</p>}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => edit(workout)}>Editar</button>
              <button className="btn-danger" onClick={() => remove(workout.id_workout)}>Eliminar</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

export default WorkoutsPage
