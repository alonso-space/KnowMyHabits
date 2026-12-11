import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import BarChart from '../components/BarChart'
import { chartColors } from '../components/chartTheme'
import RangeSelect from '../components/RangeSelect'
import TimeInput from '../components/TimeInput'
import SleepSchedule from '../components/SleepSchedule'
import StatCard from '../components/StatCard'
import { useStats } from '../hooks/useStats'
import { daysAgo, formatDuration, lastDays, shortDay } from '../lib/dates'

type SleepLog = {
  id_sleep_log: number
  sleep_date: string
  bedtime: string
  wake_time: string
  duration_minutes: number
}
type SleepForm = Pick<SleepLog, 'sleep_date' | 'bedtime' | 'wake_time'>
type SleepStats = {
  nights: number
  avg_duration_minutes: number | null
  avg_bedtime: string | null
  avg_wake_time: string | null
  days: SleepLog[]
}

const newForm = (): SleepForm => ({ sleep_date: daysAgo(0), bedtime: '23:30', wake_time: '07:00' })

function SleepPage() {
  const [logs, setLogs] = useState<SleepLog[]>([])
  const [form, setForm] = useState<SleepForm>(newForm)
  const [editing, setEditing] = useState(false)
  const [days, setDays] = useState(14)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { stats, error: statsError } = useStats<SleepStats>('/sleep', days, version)

  useEffect(() => {
    api<SleepLog[]>('/sleep').then(setLogs).catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar'))
  }, [version])

  function resetForm() {
    setEditing(false)
    setForm(newForm())
  }

  function edit({ sleep_date, bedtime, wake_time }: SleepLog) {
    setEditing(true)
    setForm({ sleep_date, bedtime, wake_time })
    document.getElementById('sleep-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api('/sleep', { method: 'POST', body: JSON.stringify(form) })
      if (editing) resetForm()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: number) {
    if (!window.confirm('¿Eliminar esta noche?')) return
    setError('')
    try {
      await api(`/sleep/${id}`, { method: 'DELETE' })
      if (editing) resetForm()
      setVersion((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  const byDate = new Map(stats?.days.map((night) => [night.sleep_date, night]))
  const points = lastDays(days).map((date) => {
    const minutes = byDate.get(date)?.duration_minutes
    return { label: shortDay(date), value: minutes === undefined ? null : minutes / 60 }
  })

  return (
    <div className="space-y-6">
      {(error || statsError) && <p className="error">{error || statsError}</p>}
      <div className="flex items-center justify-between gap-3">
        <h2 className="page-title">Sueño</h2>
        <RangeSelect value={days} onChange={setDays} />
      </div>
      <section className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard label="Duración promedio" value={formatDuration(stats?.avg_duration_minutes ?? null)} />
        <StatCard label="Hora media de dormir" value={stats?.avg_bedtime ?? '—'} />
        <StatCard label="Hora media de despertar" value={stats?.avg_wake_time ?? '—'} />
      </section>
      <BarChart title="Horas dormidas por noche" data={points} color={chartColors.chart} formatValue={(hours) => formatDuration(Math.round(hours * 60))} average={stats?.avg_duration_minutes ? stats.avg_duration_minutes / 60 : null} />
      <SleepSchedule nights={stats?.days ?? []} />
      <section id="sleep-form" className="panel scroll-mt-20">
        <h2 className="mb-4 text-lg font-semibold">{editing ? 'Editar noche' : 'Registrar noche'}</h2>
        <form onSubmit={save} className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:items-end">
          <label className="field-label col-span-2 sm:col-span-1">Día que despiertas<input type="date" required disabled={editing} value={form.sleep_date} onChange={(e) => setForm({ ...form, sleep_date: e.target.value })} /></label>
          <label className="field-label">Me acosté<TimeInput key={`${editing}-${form.sleep_date}`} value={form.bedtime} onChange={(bedtime) => setForm({ ...form, bedtime })} /></label>
          <label className="field-label">Desperté<TimeInput key={`${editing}-${form.sleep_date}`} value={form.wake_time} onChange={(wake_time) => setForm({ ...form, wake_time })} /></label>
          <button className="btn-primary col-span-2 sm:col-span-1" disabled={saving}>{editing ? 'Actualizar' : 'Guardar'}</button>
          {editing && <button type="button" className="btn-secondary col-span-2 sm:col-span-1" onClick={resetForm}>Cancelar</button>}
        </form>
        <p className="mt-2 text-xs text-muted">Guardar una fecha que ya existe la corrige.</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Últimas noches</h2>
        {logs.length === 0 && <div className="panel text-muted">Todavía no tienes noches registradas.</div>}
        {logs.slice(0, 14).map((log) => (
          <article key={log.id_sleep_log} className="panel flex items-center justify-between gap-3">
            <div>
              <h3 className="font-medium">{shortDay(log.sleep_date)}</h3>
              <p className="text-sm text-muted">{log.bedtime} → {log.wake_time} · {formatDuration(log.duration_minutes)}</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => edit(log)}>Editar</button>
              <button className="btn-danger" onClick={() => remove(log.id_sleep_log)}>Eliminar</button>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

export default SleepPage
