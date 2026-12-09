import { Suspense, lazy, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from './api'
import moonIcon from './assets/icons/moon.svg'
import dumbbellIcon from './assets/icons/dumbbell.svg'
import utensilsIcon from './assets/icons/utensils.svg'
import rulerIcon from './assets/icons/ruler.svg'
import flameIcon from './assets/icons/flame.svg'
import settingsIcon from './assets/icons/settings.svg'
import NavTabs from './components/NavTabs'
import './App.css'

// Las páginas se cargan al abrirlas: así los gráficos (Recharts) no pesan en la pantalla de login
const SleepPage = lazy(() => import('./pages/SleepPage'))
const WorkoutsPage = lazy(() => import('./pages/WorkoutsPage'))
const MealsPage = lazy(() => import('./pages/MealsPage'))
const BodyPage = lazy(() => import('./pages/BodyPage'))
const StreaksPage = lazy(() => import('./pages/StreaksPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

const TABS = [
  { id: 'sleep', label: 'Sueño', icon: moonIcon },
  { id: 'workouts', label: 'Entrenamientos', icon: dumbbellIcon },
  { id: 'meals', label: 'Comidas', icon: utensilsIcon },
  { id: 'body', label: 'Cuerpo', icon: rulerIcon },
  { id: 'streaks', label: 'Rachas', icon: flameIcon },
  { id: 'settings', label: 'Ajustes', icon: settingsIcon },
] as const
type TabId = (typeof TABS)[number]['id']

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className="text-lg font-semibold">KnowMyHabits</span>
    </div>
  )
}

function App() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [tab, setTab] = useState<TabId>('sleep')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // No hay endpoint de "quién soy": si la lista responde, la sesión sigue activa
  useEffect(() => {
    api('/workouts').then(() => setLoggedIn(true)).catch(() => setLoggedIn(false))
  }, [])

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      setLoggedIn(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } finally { setLoggedIn(false) }
  }

  if (!loggedIn) return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={login} className="panel w-full max-w-sm space-y-4">
        <Brand />
        <p className="text-sm text-muted">Inicia sesión para ver tus hábitos.</p>
        <label className="field-label">Usuario<input autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label className="field-label">Contraseña<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>{loading ? 'Entrando…' : 'Iniciar sesión'}</button>
      </form>
    </main>
  )

  return (
    <div className="flex min-h-screen flex-col pb-16 md:pb-0">
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 text-ink backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2 md:px-8">
          <Brand />
          <NavTabs tabs={TABS} current={tab} onSelect={setTab} layout="top" />
          <button className="btn-secondary" onClick={logout}>Salir</button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">
        <Suspense fallback={<p className="text-sm text-page-ink/60">Cargando…</p>}>
          {tab === 'sleep' && <SleepPage />}
          {tab === 'workouts' && <WorkoutsPage />}
          {tab === 'meals' && <MealsPage />}
          {tab === 'body' && <BodyPage />}
          {tab === 'streaks' && <StreaksPage />}
          {tab === 'settings' && <SettingsPage />}
        </Suspense>
      </main>
      <footer className="border-t border-page-ink/15 py-4 text-center text-xs text-page-ink/60">KnowMyHabits · tus hábitos, tus datos</footer>
      <NavTabs tabs={TABS} current={tab} onSelect={setTab} layout="bottom" />
    </div>
  )
}

export default App
