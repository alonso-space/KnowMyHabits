import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import DataSection from '../components/DataSection'
import { DEFAULT_COLORS, applyAppearance, currentColor, loadAppearance, saveAppearance } from '../lib/appearance'
import type { Appearance, ColorKey, Theme } from '../lib/appearance'

const THEMES: { id: Theme, label: string }[] = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
]

const COLOR_FIELDS: { key: ColorKey, label: string, hint: string, variable: string }[] = [
  { key: 'chart', label: 'Gráficos', hint: 'Barras de todas las gráficas', variable: '--color-chart' },
  { key: 'accent', label: 'Acento', hint: 'Botones, pestañas, bordes y foco', variable: '--color-accent' },
  { key: 'page', label: 'Fondo', hint: 'Fondo de la página', variable: '--color-page' },
  { key: 'surface', label: 'Contenedores', hint: 'Tarjetas, casillas y encabezado', variable: '--color-surface' },
]

function PasswordSection() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaved(false)
    if (newPassword !== confirmation) {
      setError('Las contraseñas nuevas no coinciden')
      return
    }
    setBusy(true)
    try {
      await api('/account/password', { method: 'PUT', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }) })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel space-y-4">
      <h3 className="text-lg font-semibold">Contraseña</h3>
      <form onSubmit={changePassword} className="space-y-3">
        <label className="field-label">Contraseña actual<input type="password" autoComplete="current-password" required maxLength={128} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
        <label className="field-label">Contraseña nueva<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></label>
        <label className="field-label">Repite la contraseña nueva<input type="password" autoComplete="new-password" required maxLength={128} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        {saved && <p role="status" className="text-sm">Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.</p>}
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
      </form>
    </section>
  )
}

const MAX_IMPORT_BYTES = 19 * 1024 * 1024

function ImportSection() {
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function importData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setDone(false)
    if (!file || file.size > MAX_IMPORT_BYTES) {
      setError('Elige un archivo de hasta 19 MB')
      return
    }
    setBusy(true)
    try {
      const data: unknown = JSON.parse(await file.text())
      await api('/account/import', { method: 'POST', body: JSON.stringify({ password, data }) })
      form.reset()
      setFile(null)
      setPassword('')
      setDone(true)
    } catch (err) {
      setError(err instanceof SyntaxError ? 'El archivo no es un JSON válido' : err instanceof Error ? err.message : 'No se pudo importar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel space-y-4">
      <h3 className="text-lg font-semibold">Importar datos</h3>
      <p className="max-w-prose text-sm">Carga un archivo descargado desde KnowMyHabits. <strong>Reemplaza todo lo que tienes registrado en esta cuenta</strong> y no se puede deshacer: descarga antes una copia de lo actual. Si el archivo es anterior a la sección Gastos, tus wallets se conservan.</p>
      <form onSubmit={importData} className="space-y-3">
        <label className="field-label">Archivo<input type="file" accept=".json,application/json" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <label className="field-label">Tu contraseña para confirmar<input type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        {done && <p role="status" className="text-sm">Datos importados.</p>}
        <button className="btn-danger" disabled={busy}>{busy ? 'Importando…' : 'Reemplazar mis datos'}</button>
      </form>
    </section>
  )
}

function SettingsPage({ isOwner, onAccountDeleted }: { isOwner: boolean, onAccountDeleted: () => void }) {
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
      <PasswordSection />
      <ImportSection />
      <DataSection isOwner={isOwner} onAccountDeleted={onAccountDeleted} />
    </div>
  )
}

export default SettingsPage
