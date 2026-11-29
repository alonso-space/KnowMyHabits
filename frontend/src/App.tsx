import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

type Workout = {
  id_workout: number
  workout_date: string
  duration_minutes: number
  notes: string
  intensity: number
}
type WorkoutForm = Omit<Workout, 'id_workout'>
const emptyForm: WorkoutForm = { workout_date: new Date().toISOString().slice(0, 10), duration_minutes: 30, notes: '', intensity: 3 }

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, credentials: 'include', headers: { 'Content-Type': 'application/json', ...options.headers } })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? body?.message ?? `Error ${response.status}`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}


function App() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [form, setForm] = useState<WorkoutForm>(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function loadWorkouts() {
    setWorkouts(await api<Workout[]>('/workouts'))
  }

  useEffect(() => {
    api<Workout[]>('/workouts').then((data) => {
      setWorkouts(data)
      setLoggedIn(true)
    }).catch(() => setLoggedIn(false))
  }, [])

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      await loadWorkouts()
      setLoggedIn(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  async function saveWorkout(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const path = editingId === null ? '/workouts' : `/workouts/${editingId}`
      await api(path, { method: editingId === null ? 'POST' : 'PUT', body: JSON.stringify(form) })
      await loadWorkouts()
      setForm(emptyForm)
      setEditingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setLoading(false)
    }
  }

  function editWorkout(workout: Workout) {
    setEditingId(workout.id_workout)
    setForm({ workout_date: workout.workout_date.slice(0, 10), duration_minutes: workout.duration_minutes, notes: workout.notes, intensity: workout.intensity })
  }

  async function deleteWorkout(id: number) {
    if (!window.confirm('¿Eliminar este entrenamiento?')) return
    setError('')
    try {
      await api(`/workouts/${id}`, { method: 'DELETE' })
      await loadWorkouts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar')
    }
  }

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } finally {
      setLoggedIn(false)
      setWorkouts([])
    }
  }

  if (!loggedIn) return (
    <main className="min-h-screen grid place-items-center p-4">
      <form onSubmit={login} className="panel w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">KnowMyHabits</h1>
        <p className="text-sm text-slate-500">Inicia sesión para ver tus entrenamientos.</p>
        <label className="field-label">Usuario<input autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label className="field-label">Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>{loading ? 'Entrando…' : 'Iniciar sesión'}</button>
      </form>
    </main>
  )


  return (
    <main className="mx-auto max-w-5xl p-4 md:p-8 space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div><p className="text-sm text-slate-500">KnowMyHabits</p><h1 className="text-2xl font-semibold">Entrenamientos</h1></div>
        <button className="btn-secondary" onClick={logout}>Cerrar sesión</button>
      </header>
      {error && <p className="error">{error}</p>}
      <section className="panel">
        <h2 className="text-lg font-semibold mb-4">{editingId === null ? 'Registrar entrenamiento' : 'Editar entrenamiento'}</h2>
        <form onSubmit={saveWorkout} className="grid gap-4 md:grid-cols-2">
          <label className="field-label">Fecha<input type="date" required value={form.workout_date} onChange={(e) => setForm({ ...form, workout_date: e.target.value })} /></label>
          <label className="field-label">Duración (minutos)<input type="number" min="1" max="1440" required value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} /></label>
          <label className="field-label">Intensidad (1–5)<select value={form.intensity} onChange={(e) => setForm({ ...form, intensity: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label className="field-label md:col-span-2">Notas<textarea rows={3} maxLength={200} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="flex gap-2 md:col-span-2"><button className="btn-primary" disabled={loading}>{editingId === null ? 'Guardar' : 'Actualizar'}</button>{editingId !== null && <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(emptyForm) }}>Cancelar</button>}</div>
        </form>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tus registros <span className="text-sm font-normal text-slate-500">({workouts.length})</span></h2>
        {workouts.length === 0 ? <div className="panel text-slate-500">Todavía no tienes entrenamientos registrados.</div> : workouts.map((workout) => (
          <article key={workout.id_workout} className="panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1"><h3 className="font-medium">{new Date(`${workout.workout_date.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CL')}</h3><p className="text-sm text-slate-500">{workout.duration_minutes} min · Intensidad {workout.intensity}/5</p>{workout.notes && <p className="text-sm whitespace-pre-wrap">{workout.notes}</p>}</div>
            <div className="flex gap-2"><button className="btn-secondary" onClick={() => editWorkout(workout)}>Editar</button><button className="btn-danger" onClick={() => deleteWorkout(workout.id_workout)}>Eliminar</button></div>
          </article>
        ))}
      </section>
    </main>
  )
}

export default App
