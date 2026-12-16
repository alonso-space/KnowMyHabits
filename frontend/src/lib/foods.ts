export type FoodSort = 'recent_use' | 'recent_added' | 'most_used' | 'name'
export type Sortable = { id_food: number, name: string, last_entry_id: number | null, use_count: number }

export const FOOD_SORTS: { value: FoodSort, label: string }[] = [
  { value: 'recent_use', label: 'Usados recientemente' },
  { value: 'recent_added', label: 'Agregados recientemente' },
  { value: 'most_used', label: 'Más usados' },
  { value: 'name', label: 'Nombre (A–Z)' },
]

// Ignora mayúsculas y tildes: «cafe» encuentra «Café»
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const lastUse = (food: Sortable) => food.last_entry_id ?? 0
const byName = (a: Sortable, b: Sortable) => a.name.localeCompare(b.name, 'es')

// Los identificadores crecen con el tiempo: sirven para saber qué se agregó o usó después. Lo que nunca se usó va al final, de más nuevo a más viejo
const COMPARATORS: Record<FoodSort, (a: Sortable, b: Sortable) => number> = {
  recent_use: (a, b) => lastUse(b) - lastUse(a) || b.id_food - a.id_food,
  recent_added: (a, b) => b.id_food - a.id_food,
  most_used: (a, b) => b.use_count - a.use_count || lastUse(b) - lastUse(a) || byName(a, b),
  name: byName,
}

// Cada palabra escrita debe aparecer en el nombre, en cualquier orden
export function searchFoods<T extends Sortable>(foods: T[], query: string, sort: FoodSort): T[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  return foods.filter((food) => {
    const name = normalize(food.name)
    return words.every((word) => name.includes(word))
  }).sort(COMPARATORS[sort])
}
