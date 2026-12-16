import { daysAgo } from '../lib/dates'
import { totalOf } from '../lib/nutrients'
import type { EntryNutrients, NutrientKey, NutrientTargets as Targets, NutrientTotal } from '../lib/nutrients'

type Rule = { key: 'protein_g' | NutrientKey, label: string, unit: string, kind: 'min' | 'max', goal: number, hint?: string }
type Tone = 'ok' | 'bad' | 'pending' | 'none'
type NutrientTargetsProps = { entries: EntryNutrients[], targets: Targets, date: string }

const OTHERS: { key: NutrientKey, label: string, unit: string }[] = [
  { key: 'fat_g', label: 'Grasa total', unit: 'g' },
  { key: 'monounsaturated_fat_g', label: 'Grasa monoinsaturada', unit: 'g' },
  { key: 'polyunsaturated_fat_g', label: 'Grasa poliinsaturada', unit: 'g' },
  { key: 'cholesterol_mg', label: 'Colesterol', unit: 'mg' },
  { key: 'carbs_g', label: 'Carbohidratos', unit: 'g' },
  { key: 'sugars_g', label: 'Azúcares (totales)', unit: 'g' },
]
const number = (value: number) => value.toLocaleString('es-CL')
const round = (value: number) => Math.round(value * 10) / 10

function buildRules(targets: Targets): Rule[] {
  const protein: Rule[] = targets.protein_g ? [{ key: 'protein_g', label: 'Proteína', unit: 'g', kind: 'min', goal: targets.protein_g.min, hint: `Rango recomendado: ${targets.protein_g.min} a ${targets.protein_g.max} g` }] : []
  return [
    ...protein,
    { key: 'fiber_g', label: 'Fibra', unit: 'g', kind: 'min', goal: targets.fiber_g },
    { key: 'sodium_mg', label: 'Sodio', unit: 'mg', kind: 'max', goal: targets.sodium_mg, hint: 'Equivale a unos 5 g de sal' },
    { key: 'saturated_fat_g', label: 'Grasa saturada', unit: 'g', kind: 'max', goal: targets.saturated_fat_g, hint: 'Menos del 10 % de las calorías' },
    { key: 'trans_fat_g', label: 'Grasa trans', unit: 'g', kind: 'max', goal: targets.trans_fat_g, hint: 'Menos del 1 % de las calorías' },
  ]
}

// Un mínimo sin cumplir solo es un fallo cuando el día ya terminó: a media jornada todavía se puede llegar
function describe(rule: Rule, total: NutrientTotal, isPast: boolean): { text: string, tone: Tone } {
  if (total.count === 0) return { text: 'Sin comidas registradas', tone: 'none' }
  if (total.known === 0) return { text: 'Ningún alimento declara este dato', tone: 'none' }
  const gap = number(round(Math.abs(rule.goal - total.value)))
  if (rule.kind === 'max') {
    return total.value > rule.goal ? { text: `Superaste el límite por ${gap} ${rule.unit}`, tone: 'bad' } : { text: `Dentro del límite · quedan ${gap} ${rule.unit}`, tone: 'ok' }
  }
  if (total.value >= rule.goal) return { text: 'Cumplido', tone: 'ok' }
  return isPast ? { text: `No se alcanzó: faltaron ${gap} ${rule.unit}`, tone: 'bad' } : { text: `Faltan ${gap} ${rule.unit}`, tone: 'pending' }
}

function NutrientTargets({ entries, targets, date }: NutrientTargetsProps) {
  const isPast = date < daysAgo(0)
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Metas del día</h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {buildRules(targets).map((rule) => {
          const total = totalOf(entries, rule.key)
          const { text, tone } = describe(rule, total, isPast)
          const percent = Math.min(100, (total.value / rule.goal) * 100)
          return (
            <div key={rule.key} className="panel stat-card space-y-1 p-3! sm:p-4!">
              <p className="text-xs text-muted sm:text-sm">{rule.label} ({rule.kind === 'min' ? 'mínimo' : 'máximo'})</p>
              <p className="text-xl font-bold tracking-tight sm:text-2xl">{number(total.value)} / {number(rule.goal)} {rule.unit}</p>
              <div role="progressbar" aria-label={rule.label} aria-valuemin={0} aria-valuemax={rule.goal} aria-valuenow={total.value} className="h-2 overflow-hidden rounded-full bg-line">
                <div className={`h-full ${tone === 'bad' ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${percent}%` }} />
              </div>
              <p className={`text-xs ${tone === 'bad' ? 'font-medium text-danger' : 'text-muted'}`}>{text}</p>
              {rule.hint && <p className="text-xs text-muted">{rule.hint}</p>}
              {total.count > 0 && total.known > 0 && total.known < total.count && <p className="text-xs text-muted">Datos de {total.known} de {total.count} alimentos</p>}
            </div>
          )
        })}
      </div>
      <details className="panel text-sm">
        <summary className="cursor-pointer font-medium">Otros nutrientes del día</summary>
        <dl className="mt-3 grid gap-1 sm:grid-cols-2">
          {OTHERS.map(({ key, label, unit }) => {
            const total = totalOf(entries, key)
            return (
              <div key={key} className="flex justify-between gap-2">
                <dt className="text-muted">{label}</dt>
                <dd>{total.known === 0 ? '—' : `${number(total.value)} ${unit}`}</dd>
              </div>
            )
          })}
        </dl>
        <p className="mt-3 text-xs text-muted">Sin meta propia: los azúcares de la etiqueta son totales y no distinguen los añadidos, que es lo que se limita.</p>
      </details>
      <p className="text-xs text-muted">Metas de referencia de la OMS para adultos sanos; no reemplazan la indicación de un profesional. Los totales suman solo los datos que cada alimento declara.</p>
    </section>
  )
}

export default NutrientTargets
