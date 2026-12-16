import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { api } from '../api'
import utensilsIcon from '../assets/icons/utensils.svg'
import { FOOD_SORTS, searchFoods } from '../lib/foods'
import type { FoodSort } from '../lib/foods'
import { withoutLeadingZeros } from '../lib/inputs'
import { resizeImage } from '../lib/resizeImage'
import Icon from './Icon'

// Los nutrientes obligatorios de la etiqueta chilena, por porción
const NUTRIENTS = [
  ['protein_g', 'Proteínas (g)'],
  ['fat_g', 'Grasa total (g)'],
  ['saturated_fat_g', 'Grasas saturadas (g)'],
  ['carbs_g', 'Hidratos de carbono (g)'],
  ['sugars_g', 'Azúcares totales (g)'],
  ['sodium_mg', 'Sodio (mg)'],
] as const
type NutrientKey = (typeof NUTRIENTS)[number][0]

// Los que la etiqueta no obliga a declarar: vacío es «no declarado» y se envía como null (no es lo mismo que 0)
const OPTIONAL_NUTRIENTS = [
  ['monounsaturated_fat_g', 'Grasas monoinsaturadas (g)'],
  ['polyunsaturated_fat_g', 'Grasas poliinsaturadas (g)'],
  ['trans_fat_g', 'Grasas trans (g)'],
  ['cholesterol_mg', 'Colesterol (mg)'],
  ['fiber_g', 'Fibra dietética (g)'],
  ['sugar_alcohols_g', 'Alcoholes de azúcar (g)'],
] as const
type OptionalKey = (typeof OPTIONAL_NUTRIENTS)[number][0]
const EMPTY_OPTIONAL = Object.fromEntries(OPTIONAL_NUTRIENTS.map(([key]) => [key, ''])) as Record<OptionalKey, string>

// El formulario guarda los números como texto: así se puede borrar el campo y no se cuela un 0 delante.
// Se convierten a número al enviar
type FoodForm = { name: string, serving_size: string, serving_unit: 'g' | 'ml', servings_per_pack: string, calories: string } & Record<NutrientKey, string> & Record<OptionalKey, string>
export type Food = { id_food: number, name: string, serving_size: number, serving_unit: 'g' | 'ml', servings_per_pack: number | null, calories: number, has_image: boolean, last_entry_id: number | null, use_count: number } & Record<NutrientKey, number> & Record<OptionalKey, number | null>

const newForm = (): FoodForm => ({ name: '', serving_size: '100', serving_unit: 'g', servings_per_pack: '', calories: '0', protein_g: '0', fat_g: '0', saturated_fat_g: '0', carbs_g: '0', sugars_g: '0', sodium_mg: '0', ...EMPTY_OPTIONAL })

// Línea con los datos de la etiqueta; los opcionales solo aparecen si se declararon
function nutritionLine(food: Food): string {
  const detail = (items: [string, number | null][]) => items.filter(([, value]) => value !== null).map(([label, value]) => `${label} ${value} g`).join(', ')
  return [
    `Grasa ${food.fat_g} g (${detail([['sat.', food.saturated_fat_g], ['mono.', food.monounsaturated_fat_g], ['poli.', food.polyunsaturated_fat_g], ['trans', food.trans_fat_g]])})`,
    `Carbohidratos ${food.carbs_g} g (${detail([['azúcares', food.sugars_g], ['alcoholes de azúcar', food.sugar_alcohols_g]])})`,
    ...(food.fiber_g === null ? [] : [`Fibra ${food.fiber_g} g`]),
    ...(food.cholesterol_mg === null ? [] : [`Colesterol ${food.cholesterol_mg} mg`]),
    `Sodio ${food.sodium_mg} mg`,
  ].join(' · ')
}

type FoodCatalogProps = { foods: Food[], onChange: () => void }

function FoodCatalog({ foods, onChange }: FoodCatalogProps) {
  const [form, setForm] = useState<FoodForm>(newForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<FoodSort>('recent_use')
  const formRef = useRef<HTMLFormElement>(null)
  const [busyImageId, setBusyImageId] = useState<number | null>(null)
  // La URL de la foto no cambia al reemplazarla; este número obliga al navegador a pedirla de nuevo
  const [imageStamp, setImageStamp] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const pickingFor = useRef<Food | null>(null)

  function resetForm() {
    setEditingId(null)
    setForm(newForm())
  }

  function edit(food: Food) {
    const nutrients = Object.fromEntries(NUTRIENTS.map(([key]) => [key, String(food[key])])) as Record<NutrientKey, string>
    const optional = Object.fromEntries(OPTIONAL_NUTRIENTS.map(([key]) => [key, food[key] === null ? '' : String(food[key])])) as Record<OptionalKey, string>
    setEditingId(food.id_food)
    setMoreOpen(OPTIONAL_NUTRIENTS.some(([key]) => food[key] !== null))
    setForm({ ...nutrients, ...optional, name: food.name, serving_size: String(food.serving_size), serving_unit: food.serving_unit, servings_per_pack: food.servings_per_pack === null ? '' : String(food.servings_per_pack), calories: String(food.calories) })
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const nutrients = Object.fromEntries(NUTRIENTS.map(([key]) => [key, Number(form[key])]))
      const optional = Object.fromEntries(OPTIONAL_NUTRIENTS.map(([key]) => [key, form[key] === '' ? null : Number(form[key])]))
      const body = { ...form, ...nutrients, ...optional, serving_size: Number(form.serving_size), calories: Number(form.calories), servings_per_pack: form.servings_per_pack === '' ? null : Number(form.servings_per_pack) }
      const path = editingId === null ? '/foods' : `/foods/${editingId}`
      await api(path, { method: editingId === null ? 'POST' : 'PUT', body: JSON.stringify(body) })
      resetForm()
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function remove(food: Food) {
    if (!window.confirm(`¿Eliminar "${food.name}"? Tus registros ya hechos se conservan.`)) return
    setError('')
    try {
      await api(`/foods/${food.id_food}`, { method: 'DELETE' })
      if (food.id_food === editingId) resetForm()
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  function pickImage(food: Food) {
    pickingFor.current = food
    fileInput.current?.click()
  }

  async function uploadImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    const food = pickingFor.current
    event.target.value = ''
    if (!file || !food) return
    setError('')
    setBusyImageId(food.id_food)
    try {
      const image = await resizeImage(file)
      await api(`/foods/${food.id_food}/image`, { method: 'PUT', body: image, headers: { 'Content-Type': image.type } })
      setImageStamp((value) => value + 1)
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la foto')
    } finally {
      setBusyImageId(null)
    }
  }

  async function removeImage(food: Food) {
    if (!window.confirm(`¿Quitar la foto de "${food.name}"?`)) return
    setError('')
    setBusyImageId(food.id_food)
    try {
      await api(`/foods/${food.id_food}/image`, { method: 'DELETE' })
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar la foto')
    } finally {
      setBusyImageId(null)
    }
  }

  const visibleFoods = searchFoods(foods, query, sort)
  return (
    <section className="panel space-y-4">
      <h2 className="text-lg font-semibold">Mis alimentos <span className="text-sm font-normal text-muted">({query.trim() ? `${visibleFoods.length} de ${foods.length}` : foods.length})</span></h2>
      <p className="text-sm text-muted">Cada alimento representa una porción: copia los valores de la columna «por porción» de la etiqueta.</p>
      {error && <p className="error">{error}</p>}
      <form ref={formRef} onSubmit={save} className="grid scroll-mt-20 gap-4 md:grid-cols-3">
        {editingId !== null && <p className="text-sm font-medium md:col-span-3">Editando un alimento. Las comidas ya registradas no cambian.</p>}
        <label className="field-label md:col-span-3">Nombre<input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field-label">Tamaño de 1 porción<input type="number" min="0.1" max="10000" step="any" required value={form.serving_size} onChange={(e) => setForm({ ...form, serving_size: withoutLeadingZeros(e.target.value) })} /></label>
        <label className="field-label">Unidad
          <select value={form.serving_unit} onChange={(e) => setForm({ ...form, serving_unit: e.target.value === 'ml' ? 'ml' : 'g' })}>
            <option value="g">g</option>
            <option value="ml">ml</option>
          </select>
        </label>
        <label className="field-label">Porciones por envase<input type="number" min="0.1" max="1000" step="any" value={form.servings_per_pack} onChange={(e) => setForm({ ...form, servings_per_pack: withoutLeadingZeros(e.target.value) })} /></label>
        <label className="field-label">Energía (kcal)<input type="number" min="0" max="5000" step="1" required value={form.calories} onChange={(e) => setForm({ ...form, calories: withoutLeadingZeros(e.target.value) })} /></label>
        {NUTRIENTS.map(([key, label]) => (
          <label key={key} className="field-label">{label}<input type="number" min="0" step="any" required value={form[key]} onChange={(e) => setForm({ ...form, [key]: withoutLeadingZeros(e.target.value) })} /></label>
        ))}
        <details open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)} className="md:col-span-3">
          <summary className="cursor-pointer text-sm font-medium">Más datos de la etiqueta (opcionales)</summary>
          <p className="mt-2 text-sm text-muted">Déjalos vacíos si la etiqueta no los indica: vacío es «no declarado», no 0. El alcohol de azúcar es solo informativo y no se suma a los hidratos de carbono ni a las calorías.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {OPTIONAL_NUTRIENTS.map(([key, label]) => (
              <label key={key} className="field-label">{label}<input type="number" min="0" step="any" value={form[key]} onChange={(e) => setForm({ ...form, [key]: withoutLeadingZeros(e.target.value) })} /></label>
            ))}
          </div>
        </details>
        <div className="flex gap-2 md:col-span-3">
          <button className="btn-primary" disabled={saving}>{editingId === null ? 'Guardar alimento' : 'Actualizar alimento'}</button>
          {editingId !== null && <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button>}
        </div>
      </form>
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={uploadImage} />
      {foods.length > 1 && (
        <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-[1fr_auto]">
          <label className="field-label">Buscar alimento<input type="search" autoComplete="off" maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <label className="field-label">Ordenar por
            <select value={sort} onChange={(e) => setSort(e.target.value as FoodSort)}>
              {FOOD_SORTS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
      )}
      {visibleFoods.length === 0 && foods.length > 0 && <p className="text-sm text-muted">Ningún alimento coincide con «{query.trim()}».</p>}
      {visibleFoods.map((food) => (
        <article key={food.id_food} className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {food.has_image
              ? <img src={`/foods/${food.id_food}/image?v=${imageStamp}`} alt={`Foto de ${food.name}`} className="size-16 shrink-0 rounded-md border border-line object-cover" loading="lazy" />
              : <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-line text-muted"><Icon src={utensilsIcon} /></div>}
            <div className="space-y-1">
              <h3 className="font-medium">{food.name}</h3>
              <p className="text-sm text-muted">1 porción = {food.serving_size} {food.serving_unit}{food.servings_per_pack !== null && ` · ${food.servings_per_pack} por envase`} · {food.calories} kcal · {food.protein_g} g proteína</p>
              <p className="text-xs text-muted">{nutritionLine(food)}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" disabled={busyImageId === food.id_food} onClick={() => pickImage(food)}>{busyImageId === food.id_food ? 'Subiendo…' : food.has_image ? 'Cambiar foto' : 'Subir foto'}</button>
            {food.has_image && <button className="btn-secondary" disabled={busyImageId === food.id_food} onClick={() => removeImage(food)}>Quitar foto</button>}
            <button className="btn-secondary" onClick={() => edit(food)}>Editar</button>
            <button className="btn-danger" onClick={() => remove(food)}>Eliminar</button>
          </div>
        </article>
      ))}
    </section>
  )
}

export default FoodCatalog
