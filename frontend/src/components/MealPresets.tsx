import { shortDay } from '../lib/dates'

export type Preset = { id_meal_preset: number, name: string, items: { food_id: number, name: string, servings: number, calories: number }[] }

type MealPresetsProps = {
  presets: Preset[]
  date: string
  busy: boolean
  onApply: (preset: Preset) => void
  onRemove: (preset: Preset) => void
}

function MealPresets({ presets, date, busy, onApply, onRemove }: MealPresetsProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Presets <span className="text-sm font-normal text-muted">({presets.length})</span></h2>
      {presets.length === 0 && <div className="panel text-muted">Guarda una comida como preset desde la lista de abajo y podrás registrarla con un toque.</div>}
      {presets.map((preset) => (
        <article key={preset.id_meal_preset} className="panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="font-medium">{preset.name}</h3>
            <p className="text-sm text-muted">{preset.items.length === 0 ? 'Sin alimentos' : preset.items.map((item) => `${item.name} × ${item.servings}`).join(', ')} · {preset.items.reduce((sum, item) => sum + item.calories, 0)} kcal</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={busy || preset.items.length === 0} onClick={() => onApply(preset)}>Agregar al {shortDay(date)}</button>
            <button className="btn-danger" onClick={() => onRemove(preset)}>Eliminar</button>
          </div>
        </article>
      ))}
    </section>
  )
}

export default MealPresets
