import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { daysAgo } from '../lib/dates'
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

function DataSection({ onAccountDeleted }: { onAccountDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function exportData() {
    setError('')
    try {
      const data = await api<unknown>('/account/export')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      link.download = `kmh-datos-${daysAgo(0)}.json`
      link.click()
      URL.revokeObjectURL(link.href)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron descargar tus datos')
    }
  }

  async function deleteAccount(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/account', { method: 'DELETE', body: JSON.stringify({ password }) })
      onAccountDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar la cuenta')
      setBusy(false)
    }
  }

  return (
    <section className="panel space-y-4">
      <h3 className="text-lg font-semibold">Mis datos</h3>
      <div className="space-y-2">
        <button className="btn-secondary" onClick={exportData}>Descargar mis datos</button>
        <p className="text-xs text-muted">Un archivo JSON con todo lo que has registrado (incluidas las fotos de tus alimentos), sin tu contraseña.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {!confirming && <button className="btn-danger" onClick={() => setConfirming(true)}>Borrar mi cuenta…</button>}
      {confirming && (
        <form onSubmit={deleteAccount} className="space-y-3">
          <p className="max-w-prose text-sm">Se borrarán tu cuenta y todos tus datos de forma permanente; no se puede deshacer. Si quieres conservarlos, descárgalos antes.</p>
          <label className="field-label">Tu contraseña para confirmar<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            <button className="btn-danger" disabled={busy}>{busy ? 'Borrando…' : 'Borrar definitivamente'}</button>
            <button type="button" className="btn-secondary" onClick={() => { setConfirming(false); setPassword(''); setError('') }}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  )
}

function SettingsPage({ onAccountDeleted }: { onAccountDeleted: () => void }) {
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
      <DataSection onAccountDeleted={onAccountDeleted} />
    </div>
  )
}

export default SettingsPage
