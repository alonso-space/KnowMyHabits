import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { api } from '../api'
import utensilsIcon from '../assets/icons/utensils.svg'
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

// El formulario guarda los números como texto: así se puede borrar el campo y no se cuela un 0 delante.
// Se convierten a número al enviar
type FoodForm = { name: string, serving_size: string, serving_unit: 'g' | 'ml', servings_per_pack: string, calories: string } & Record<NutrientKey, string>
export type Food = { id_food: number, name: string, serving_size: number, serving_unit: 'g' | 'ml', servings_per_pack: number | null, calories: number, has_image: boolean } & Record<NutrientKey, number>

const newForm = (): FoodForm => ({ name: '', serving_size: '100', serving_unit: 'g', servings_per_pack: '', calories: '0', protein_g: '0', fat_g: '0', saturated_fat_g: '0', carbs_g: '0', sugars_g: '0', sodium_mg: '0' })

type FoodCatalogProps = { foods: Food[], onChange: () => void }

function FoodCatalog({ foods, onChange }: FoodCatalogProps) {
  const [form, setForm] = useState<FoodForm>(newForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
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
    setEditingId(food.id_food)
    setForm({ ...nutrients, name: food.name, serving_size: String(food.serving_size), serving_unit: food.serving_unit, servings_per_pack: food.servings_per_pack === null ? '' : String(food.servings_per_pack), calories: String(food.calories) })
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const nutrients = Object.fromEntries(NUTRIENTS.map(([key]) => [key, Number(form[key])]))
      const body = { ...form, ...nutrients, serving_size: Number(form.serving_size), calories: Number(form.calories), servings_per_pack: form.servings_per_pack === '' ? null : Number(form.servings_per_pack) }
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

  return (
    <section className="panel space-y-4">
      <h2 className="text-lg font-semibold">Mis alimentos <span className="text-sm font-normal text-muted">({foods.length})</span></h2>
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
        <div className="flex gap-2 md:col-span-3">
          <button className="btn-primary" disabled={saving}>{editingId === null ? 'Guardar alimento' : 'Actualizar alimento'}</button>
          {editingId !== null && <button type="button" className="btn-secondary" onClick={resetForm}>Cancelar</button>}
        </div>
      </form>
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={uploadImage} />
      {foods.map((food) => (
        <article key={food.id_food} className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {food.has_image
              ? <img src={`/foods/${food.id_food}/image?v=${imageStamp}`} alt={`Foto de ${food.name}`} className="size-16 shrink-0 rounded-md border border-line object-cover" />
              : <div className="flex size-16 shrink-0 items-center justify-center rounded-md border border-line text-muted"><Icon src={utensilsIcon} /></div>}
            <div className="space-y-1">
              <h3 className="font-medium">{food.name}</h3>
              <p className="text-sm text-muted">1 porción = {food.serving_size} {food.serving_unit}{food.servings_per_pack !== null && ` · ${food.servings_per_pack} por envase`} · {food.calories} kcal · {food.protein_g} g proteína</p>
              <p className="text-xs text-muted">Grasa {food.fat_g} g (sat. {food.saturated_fat_g} g) · Carbohidratos {food.carbs_g} g (azúcares {food.sugars_g} g) · Sodio {food.sodium_mg} mg</p>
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
