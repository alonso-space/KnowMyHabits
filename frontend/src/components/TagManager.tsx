import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { categoryColors } from './chartTheme'

export type Tag = { id_tag: number, name: string, color: string }

const newTag = { name: '', color: categoryColors[0] }

function TagManager({ tags, onChange }: { tags: Tag[], onChange: () => void }) {
  const [form, setForm] = useState(newTag)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      setEditingId(null)
      setForm(newTag)
      onChange()
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la etiqueta') }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const path = editingId === null ? '/wallets/tags' : `/wallets/tags/${editingId}`
    return run(() => api(path, { method: editingId === null ? 'POST' : 'PUT', body: JSON.stringify(form) }))
  }

  function remove(tag: Tag) {
    if (!window.confirm(`¿Eliminar la etiqueta "${tag.name}"? Sus gastos quedarán sin etiqueta.`)) return
    return run(() => api(`/wallets/tags/${tag.id_tag}`, { method: 'DELETE' }))
  }

  function edit(tag: Tag) {
    setEditingId(tag.id_tag)
    setForm({ name: tag.name, color: tag.color })
  }

  return (
    <section className="panel space-y-3">
      <h3 className="text-lg font-semibold">Etiquetas</h3>
      {error && <p className="error">{error}</p>}
      {tags.map((tag) => (
        <div key={tag.id_tag} className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: tag.color }} />
          <span className="flex-1">{tag.name}</span>
          <button className="btn-secondary" onClick={() => edit(tag)}>Editar</button>
          <button className="btn-secondary" aria-label={`Eliminar ${tag.name}`} onClick={() => remove(tag)}>✕</button>
        </div>
      ))}
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-3">
        <label className="field-label">{editingId === null ? 'Nueva etiqueta' : 'Nombre'}<input required maxLength={30} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field-label">Color<input type="color" className="w-full p-1" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></label>
        <div className="flex gap-2 self-end">
          <button className="btn-primary flex-1">{editingId === null ? 'Crear' : 'Guardar'}</button>
          {editingId !== null && <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(newTag) }}>Cancelar</button>}
        </div>
      </form>
    </section>
  )
}

export default TagManager
