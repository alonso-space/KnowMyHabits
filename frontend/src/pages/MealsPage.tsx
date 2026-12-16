import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import BarChart from '../components/BarChart'
import { chartColors } from '../components/chartTheme'
import FoodCatalog from '../components/FoodCatalog'
import type { Food } from '../components/FoodCatalog'
import MealItemRow from '../components/MealItemRow'
import type { MealItemForm } from '../components/MealItemRow'
import MealPresets from '../components/MealPresets'
import NutrientTargets from '../components/NutrientTargets'
import type { Preset } from '../components/MealPresets'
import RangeSelect from '../components/RangeSelect'
import StatCard from '../components/StatCard'
import { useStats } from '../hooks/useStats'
import { daysAgo, lastDays, shortDay } from '../lib/dates'
import { describePlan } from '../lib/goal'
import type { Goal, GoalPlan } from '../lib/goal'
import type { NutrientKey, NutrientTargets as Targets } from '../lib/nutrients'

type MealEntry = {
  id_meal_entry: number
  food_id: number | null
  name: string
  servings: number
  calories: number
  protein_g: number
} & Partial<Record<NutrientKey, number | null>>
type Meal = {
  id_meal: number
  meal_date: string
  name: string
  entries: MealEntry[]
}
const MEAL_NAMES = ['Desayuno', 'Almuerzo', 'Once', 'Cena', 'Colación']
const newItem = (key: number): MealItemForm => ({ key, foodId: '', servings: '1', name: '', calories: '0', protein: '0' })
type BodyTarget = { profile: object | null, nutrient_targets: Targets | null, weight_kg: number | null, maintenance_calories: number | null, goal: Goal | null, plan: GoalPlan | null, daily_target_calories: number | null }
type MealStats = { days: { meal_date: string, calories: number, protein_g: number }[] }

function MealsPage() {
  const [date, setDate] = useState(() => daysAgo(0))
  const [meals, setMeals] = useState<Meal[]>([])
  const [foods, setFoods] = useState<Food[]>([])
  const [mealName, setMealName] = useState('')
  // Los números de cada fila se guardan como texto (se puede borrar el campo, sin 0 pegado delante) y se convierten al enviar
  const [items, setItems] = useState<MealItemForm[]>(() => [newItem(0)])
  const nextKey = useRef(1)
  const [editingId, setEditingId] = useState<number | null>(null)
  const formSection = useRef<HTMLElement>(null)
  const [days, setDays] = useState(30)
  const [version, setVersion] = useState(0)
  const [foodsVersion, setFoodsVersion] = useState(0)
  const [presets, setPresets] = useState<Preset[]>([])
  const [presetsVersion, setPresetsVersion] = useState(0)
  const [body, setBody] = useState<BodyTarget | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { stats, error: statsError } = useStats<MealStats>('/meals', days, version)

  useEffect(() => {
    api<Meal[]>(`/meals?date=${date}`).then(setMeals).catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar'))
  }, [date, version])

  useEffect(() => {
    api<Food[]>('/foods').then(setFoods).catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los alimentos'))
  }, [foodsVersion, version])

  useEffect(() => {
    api<Preset[]>('/presets').then(setPresets).catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los presets'))
  }, [presetsVersion, foodsVersion])

  // La meta es opcional (hace falta el perfil de Cuerpo): si no carga, el gráfico simplemente no la muestra
  useEffect(() => {
    api<BodyTarget>('/body').then(setBody).catch(() => setBody(null))
  }, [])

  function updateItem(key: number, patch: Partial<MealItemForm>) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item))
  }

  function resetForm() {
    setEditingId(null)
    setMealName('')
    setItems([newItem(nextKey.current++)])
  }

  function edit(meal: Meal) {
    setEditingId(meal.id_meal)
    setMealName(meal.name)
    setItems(meal.entries.map((entry) => ({ key: nextKey.current++, foodId: entry.food_id === null ? '' : String(entry.food_id), servings: String(entry.servings), name: entry.name, calories: String(entry.calories), protein: String(entry.protein_g) })))
    formSection.current?.scrollIntoView({ behavior: 'smooth' })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const body = {
        meal_date: date,
        name: mealName,
        items: items.map((item) => {
          const food = foods.find((candidate) => String(candidate.id_food) === item.foodId)
          return food ? { food_id: food.id_food, servings: Number(item.servings) } : { name: item.name, calories: Number(item.calories), protein_g: Number(item.protein) }
        }),
      }
      const path = editingId === null ? '/meals' : `/meals/${editingId}`
      await api(path, { method: editingId === null ? 'POST' : 'PUT', body: JSON.stringify(body) })
      resetForm()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function applyPreset(preset: Preset) {
    setError('')
    setSaving(true)
    try {
      await api(`/presets/${preset.id_meal_preset}/apply`, { method: 'POST', body: JSON.stringify({ meal_date: date }) })
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el preset')
    } finally {
      setSaving(false)
    }
  }

  async function saveAsPreset(meal: Meal) {
    const items = meal.entries.flatMap((entry) => entry.food_id === null ? [] : [{ food_id: entry.food_id, servings: entry.servings }])
    const name = window.prompt('Nombre del preset', meal.name)?.trim()
    if (!name) return
    setError('')
    try {
      await api('/presets', { method: 'POST', body: JSON.stringify({ name, items }) })
      setPresetsVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el preset')
    }
  }

  async function removePreset(preset: Preset) {
    if (!window.confirm(`¿Eliminar el preset "${preset.name}"?`)) return
    setError('')
    try {
      await api(`/presets/${preset.id_meal_preset}`, { method: 'DELETE' })
      setPresetsVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el preset')
    }
  }

  async function remove(id: number) {
    if (!window.confirm('¿Eliminar esta comida con todos sus alimentos?')) return
    setError('')
    try {
      await api(`/meals/${id}`, { method: 'DELETE' })
      if (id === editingId) resetForm()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  const entries = meals.flatMap((meal) => meal.entries)
  const dayCalories = entries.reduce((sum, entry) => sum + entry.calories, 0)
  const target = body?.daily_target_calories ?? null
  const remaining = target === null ? null : target - dayCalories
  const dayLabel = date === daysAgo(0) ? 'Hoy' : 'Ese día'
  const gaining = body?.plan?.type === 'gain'
  const dayProtein = Math.round(entries.reduce((sum, entry) => sum + entry.protein_g, 0) * 10) / 10
  const byDate = new Map(stats?.days.map((day) => [day.meal_date, day]))
  const points = lastDays(days).map((day) => ({ label: shortDay(day), value: byDate.get(day)?.calories ?? null }))
  const trackedDays = stats?.days.length ?? 0
  const averagePerTrackedDay = stats && trackedDays > 0 ? Math.round(stats.days.reduce((sum, day) => sum + day.calories, 0) / trackedDays) : null

  return (
    <div className="space-y-6">
      {(error || statsError) && <p className="error">{error || statsError}</p>}
      <div className="flex items-center justify-between gap-3">
        <h2 className="page-title">Comidas</h2>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <section className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Calorías del día" value={target === null ? `${dayCalories} kcal` : `${dayCalories} / ${target} kcal`} />
        <StatCard label="Proteína del día" value={`${dayProtein} g`} />
        <StatCard label="Promedio diario" value={averagePerTrackedDay === null ? '—' : `${averagePerTrackedDay} kcal`} />
        <StatCard label="Días registrados" value={stats ? `${trackedDays} de ${days}` : '—'} />
      </section>
      {body?.plan && body.goal && body.weight_kg !== null && body.maintenance_calories !== null && remaining !== null && (
        <section className="panel space-y-1 text-sm">
          <p>{describePlan(body.plan, body.goal, body.weight_kg, body.maintenance_calories)}</p>
          <p className="font-medium">{remaining >= 0 ? `${dayLabel} ${gaining ? 'te faltan' : 'te quedan'} ${remaining} kcal` : `${dayLabel} ${gaining ? 'superaste' : 'te pasaste de'} tu objetivo por ${-remaining} kcal`}.</p>
        </section>
      )}
      {body?.nutrient_targets && <NutrientTargets entries={entries} targets={body.nutrient_targets} date={date} />}
      {body?.profile === null && <p className="panel text-sm text-muted">Completa tu perfil en Cuerpo para ver tus metas diarias de proteína, fibra y otros nutrientes.</p>}
      <BarChart title="Calorías por día" data={points} color={chartColors.chart} formatValue={(kcal) => `${kcal} kcal`} average={averagePerTrackedDay} averageLabel="Prom. día registrado" target={target} targetLabel={body?.plan ? 'Objetivo' : 'Mantenimiento'} />
      <MealPresets presets={presets} date={date} busy={saving} onApply={applyPreset} onRemove={removePreset} />
      <section ref={formSection} className="panel scroll-mt-20">
        <h2 className="mb-4 text-lg font-semibold">{editingId === null ? 'Registrar comida' : 'Editar comida'}</h2>
        {editingId !== null && <p className="mb-4 text-sm text-muted">Al guardar se recalcula con los valores actuales del catálogo.</p>}
        <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          <label className="field-label">Día<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field-label">Comida
            <input required maxLength={60} list="meal-names" placeholder="Desayuno, almuerzo…" value={mealName} onChange={(e) => setMealName(e.target.value)} />
            <datalist id="meal-names">{MEAL_NAMES.map((name) => <option key={name} value={name} />)}</datalist>
          </label>
          <div className="space-y-3 md:col-span-2">
            {items.map((item) => (
              <MealItemRow key={item.key} item={item} foods={foods} canRemove={items.length > 1} onChange={(patch) => updateItem(item.key, patch)} onRemove={() => setItems((current) => current.filter((candidate) => candidate.key !== item.key))} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button type="button" className="btn-secondary" disabled={items.length >= 30} onClick={() => setItems((current) => [...current, newItem(nextKey.current++)])}>Agregar otro alimento</button>
            <button className="btn-primary" disabled={saving}>{editingId === null ? 'Guardar comida' : 'Actualizar comida'}</button>
            {editingId !== null && <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button>}
          </div>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Lo que comiste el {new Date(`${date}T12:00:00`).toLocaleDateString('es-CL')} <span className="text-sm font-normal text-muted">({meals.length})</span></h2>
        {meals.length === 0 && <div className="panel text-muted">Todavía no registras comidas este día.</div>}
        {meals.map((meal) => (
          <article key={meal.id_meal} className="panel space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-medium">{meal.name}</h3>
                <p className="text-sm text-muted">{meal.entries.reduce((sum, entry) => sum + entry.calories, 0)} kcal · {Math.round(meal.entries.reduce((sum, entry) => sum + entry.protein_g, 0) * 10) / 10} g proteína</p>
              </div>
              <div className="flex gap-2">
                {meal.entries.some((entry) => entry.food_id !== null) && <button className="btn-secondary" title="Solo guarda los alimentos del catálogo" onClick={() => saveAsPreset(meal)}>Guardar como preset</button>}
                <button className="btn-secondary" onClick={() => edit(meal)}>Editar</button>
                <button className="btn-danger" onClick={() => remove(meal.id_meal)}>Eliminar</button>
              </div>
            </div>
            <ul className="space-y-1 text-sm">
              {meal.entries.map((entry) => (
                <li key={entry.id_meal_entry} className="flex justify-between gap-3">
                  <span>{entry.name}{entry.food_id !== null && <span className="text-muted"> · {entry.servings} porc.</span>}</span>
                  <span className="text-muted">{entry.calories} kcal</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <FoodCatalog foods={foods} onChange={() => setFoodsVersion((value) => value + 1)} />
    </div>
  )
}

export default MealsPage
