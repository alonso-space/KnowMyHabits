import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import StreakCard from '../components/StreakCard'
import type { Streak } from '../components/StreakCard'
import { daysAgo } from '../lib/dates'
import { loadLastFlameColor, saveLastFlameColor } from '../lib/flameColor'

type StreakForm = { name: string, description: string, goal: string, flame_color: string }

const newForm = (): StreakForm => ({ name: '', description: '', goal: '', flame_color: loadLastFlameColor() })

function StreaksPage() {
  const [streaks, setStreaks] = useState<Streak[]>([])
  const [form, setForm] = useState<StreakForm>(newForm)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const formRef = useRef<HTMLElement>(null)

  // El servidor no sabe en qué día estás tú: se lo enviamos con la fecha local
  const today = () => daysAgo(0)

  useEffect(() => {
    api<Streak[]>(`/streaks?today=${daysAgo(0)}`).then(setStreaks).catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar'))
  }, [])

  function replace(updated: Streak) {
    setStreaks((current) => current.map((streak) => (streak.id_streak === updated.id_streak ? updated : streak)))
  }

  async function run(action: () => Promise<void>, fallback: string) {
    setError('')
    try { await action() } catch (err) { setError(err instanceof Error ? err.message : fallback) }
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    await run(async () => {
      const body = JSON.stringify({ ...form, today: today() })
      if (editingId === null) {
        const created = await api<Streak>('/streaks', { method: 'POST', body })
        setStreaks((current) => [...current, created])
        saveLastFlameColor(form.flame_color)
      } else {
        replace(await api<Streak>(`/streaks/${editingId}`, { method: 'PUT', body }))
      }
      cancelEdit()
    }, 'No se pudo guardar')
    setSaving(false)
  }

  function edit(streak: Streak) {
    setEditingId(streak.id_streak)
    setForm({ name: streak.name, description: streak.description, goal: streak.goal, flame_color: streak.flame_color })
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(newForm())
  }

  const light = (id: number) => run(async () => replace(await api<Streak>(`/streaks/${id}/light`, { method: 'POST', body: JSON.stringify({ today: today() }) })), 'No se pudo encender')

  const extinguish = (id: number) => {
    if (!window.confirm('¿Apagar esta racha? La cuenta empezará de cero cuando la enciendas otra vez.')) return
    return run(async () => replace(await api<Streak>(`/streaks/${id}/extinguish`, { method: 'POST', body: JSON.stringify({ today: today() }) })), 'No se pudo apagar')
  }

  const remove = (id: number) => {
    if (!window.confirm('¿Eliminar esta racha y su historial?')) return
    return run(async () => {
      await api(`/streaks/${id}`, { method: 'DELETE' })
      setStreaks((current) => current.filter((streak) => streak.id_streak !== id))
      if (editingId === id) cancelEdit()
    }, 'No se pudo eliminar')
  }

  return (
    <div className="space-y-6">
      <h2 className="page-title">Rachas</h2>
      {error && <p className="error">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {streaks.map((streak) => <StreakCard key={streak.id_streak} streak={streak} onLight={light} onEdit={edit} onExtinguish={extinguish} onDelete={remove} />)}
        {streaks.length === 0 && <div className="panel text-muted sm:col-span-2 lg:col-span-3">Todavía no tienes rachas. Crea la primera abajo.</div>}
      </section>
      <section className="panel" ref={formRef}>
        <h2 className="mb-4 text-lg font-semibold">{editingId === null ? 'Nueva racha' : 'Editar racha'}</h2>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="field-label">Nombre<input required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field-label">Meta<input maxLength={100} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></label>
          <label className="field-label sm:col-span-2">Descripción<textarea rows={2} maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="field-label">Color de la llama<input type="color" className="w-full p-1" value={form.flame_color} onChange={(e) => setForm({ ...form, flame_color: e.target.value })} /></label>
          <div className="flex gap-2 self-end">
            <button className="btn-primary flex-1" disabled={saving}>{editingId === null ? 'Crear racha' : 'Guardar cambios'}</button>
            {editingId !== null && <button type="button" className="btn-secondary" onClick={cancelEdit}>Cancelar</button>}
          </div>
        </form>
      </section>
    </div>
  )
}

export default StreaksPage
