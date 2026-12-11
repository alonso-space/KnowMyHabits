import { withoutLeadingZeros } from '../lib/inputs'
import type { Food } from './FoodCatalog'

export type MealItemForm = { key: number, foodId: string, servings: string, name: string, calories: string, protein: string }

type MealItemRowProps = {
  item: MealItemForm
  foods: Food[]
  canRemove: boolean
  onChange: (patch: Partial<MealItemForm>) => void
  onRemove: () => void
}

function MealItemRow({ item, foods, canRemove, onChange, onRemove }: MealItemRowProps) {
  // Si el alimento elegido se eliminó, la fila vuelve al ingreso manual
  const food = foods.find((candidate) => String(candidate.id_food) === item.foodId)
  return (
    <div className="grid gap-3 rounded-lg border border-line p-3 md:grid-cols-2">
      <label className="field-label">Alimento
        <select value={food ? item.foodId : ''} onChange={(e) => onChange({ foodId: e.target.value })}>
          <option value="">Otro (ingreso manual)</option>
          {foods.map((candidate) => <option key={candidate.id_food} value={candidate.id_food}>{candidate.name}</option>)}
        </select>
      </label>
      {food ? (
        <label className="field-label">Porciones (1 = {food.serving_size} {food.serving_unit}; puede ser 0.5) · ≈ {Math.round(food.calories * Number(item.servings))} kcal
          <input type="number" min="0.01" max="100" step="any" required value={item.servings} onChange={(e) => onChange({ servings: withoutLeadingZeros(e.target.value) })} />
        </label>
      ) : (
        <>
          <label className="field-label md:col-span-2">Nombre<input required maxLength={100} value={item.name} onChange={(e) => onChange({ name: e.target.value })} /></label>
          <label className="field-label">Calorías (kcal)<input type="number" min="0" max="20000" step="1" required value={item.calories} onChange={(e) => onChange({ calories: withoutLeadingZeros(e.target.value) })} /></label>
          <label className="field-label">Proteína (g)<input type="number" min="0" max="1000" step="any" value={item.protein} onChange={(e) => onChange({ protein: withoutLeadingZeros(e.target.value) })} /></label>
        </>
      )}
      {canRemove && <div className="md:col-span-2"><button type="button" className="btn-danger" onClick={onRemove}>Quitar alimento</button></div>}
    </div>
  )
}

export default MealItemRow
