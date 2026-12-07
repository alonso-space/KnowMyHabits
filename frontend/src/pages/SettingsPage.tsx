import { useState } from 'react'
import { DEFAULT_COLORS, applyAppearance, currentColor, loadAppearance, saveAppearance } from '../lib/appearance'
import type { Appearance, ColorKey, Theme } from '../lib/appearance'

const THEMES: { id: Theme, label: string }[] = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
]

const COLOR_FIELDS: { key: ColorKey, label: string, hint: string, variable: string }[] = [
  { key: 'chart', label: 'Gráficos', hint: 'Barras de todas las gráficas', variable: '--color-chart' },
  { key: 'accent', label: 'Acento', hint: 'Pestaña activa, títulos y foco', variable: '--color-accent' },
  { key: 'page', label: 'Fondo', hint: 'Fondo de la página', variable: '--color-page' },
  { key: 'surface', label: 'Contenedores', hint: 'Tarjetas, casillas y encabezado', variable: '--color-surface' },
]

function SettingsPage() {
  const [appearance, setAppearance] = useState<Appearance>(loadAppearance)

  function update(next: Appearance) {
    setAppearance(next)
    applyAppearance(next)
    saveAppearance(next)
  }

  const defaultFor = (key: ColorKey, variable: string) => appearance.colors[key] ?? (key === 'chart' || key === 'accent' ? DEFAULT_COLORS[key] : currentColor(variable))

  return (
    <div className="space-y-6">
      <h2 className="page-title">Ajustes</h2>
      <section className="panel space-y-3">
        <h3 className="text-lg font-semibold">Tema</h3>
        <div className="flex flex-wrap gap-2">
          {THEMES.map(({ id, label }) => (
            <button key={id} className={appearance.theme === id ? 'btn-primary' : 'btn-secondary'} aria-pressed={appearance.theme === id} onClick={() => update({ ...appearance, theme: id })}>{label}</button>
          ))}
        </div>
        <p className="text-xs text-muted">«Sistema» sigue el modo claro u oscuro de tu dispositivo.</p>
      </section>
      <section className="panel space-y-4">
        <h3 className="text-lg font-semibold">Colores</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {COLOR_FIELDS.map(({ key, label, hint, variable }) => (
            <label key={key} className="field-label">{label}<span className="text-xs font-normal text-muted">{hint}</span>
              <input type="color" className="w-full p-1" value={defaultFor(key, variable)} onChange={(e) => update({ ...appearance, colors: { ...appearance.colors, [key]: e.target.value } })} />
            </label>
          ))}
        </div>
        <button className="btn-secondary" onClick={() => update({ ...appearance, colors: { chart: null, accent: null, page: null, surface: null } })}>Restablecer colores</button>
        <p className="text-xs text-muted">Se guardan solo en este navegador. El texto y las líneas se ajustan solos para que se lean.</p>
      </section>
    </div>
  )
}

export default SettingsPage
