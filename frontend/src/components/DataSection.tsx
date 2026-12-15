import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { daysAgo } from '../lib/dates'

function DataSection({ isOwner, onAccountDeleted }: { isOwner: boolean, onAccountDeleted: () => void }) {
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
      {isOwner && <p className="text-xs text-muted">El propietario no puede borrar su cuenta: es el único que administra esta instalación.</p>}
      {!isOwner && !confirming && <button className="btn-danger" onClick={() => setConfirming(true)}>Borrar mi cuenta…</button>}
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

export default DataSection
