import { Suspense, lazy, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from './api'
import moonIcon from './assets/icons/moon.svg'
import dumbbellIcon from './assets/icons/dumbbell.svg'
import utensilsIcon from './assets/icons/utensils.svg'
import rulerIcon from './assets/icons/ruler.svg'
import flameIcon from './assets/icons/flame.svg'
import walletIcon from './assets/icons/wallet.svg'
import settingsIcon from './assets/icons/settings.svg'
import shieldIcon from './assets/icons/shield.svg'
import DataSection from './components/DataSection'
import NavTabs from './components/NavTabs'
import './App.css'

// Las páginas se cargan al abrirlas: así los gráficos (Recharts) no pesan en la pantalla de login
const SleepPage = lazy(() => import('./pages/SleepPage'))
const WorkoutsPage = lazy(() => import('./pages/WorkoutsPage'))
const MealsPage = lazy(() => import('./pages/MealsPage'))
const BodyPage = lazy(() => import('./pages/BodyPage'))
const StreaksPage = lazy(() => import('./pages/StreaksPage'))
const WalletsPage = lazy(() => import('./pages/WalletsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))

const TABS = [
  { id: 'sleep', label: 'Sueño', icon: moonIcon },
  { id: 'workouts', label: 'Entrenamientos', icon: dumbbellIcon },
  { id: 'meals', label: 'Comidas', icon: utensilsIcon },
  { id: 'body', label: 'Cuerpo', icon: rulerIcon },
  { id: 'streaks', label: 'Rachas', icon: flameIcon },
  { id: 'wallets', label: 'Gastos', icon: walletIcon },
  { id: 'settings', label: 'Ajustes', icon: settingsIcon },
] as const
type TabId = (typeof TABS)[number]['id'] | 'admin'
type Me = { id_user: number, role: 'owner' | 'admin' | 'member', trusted: boolean, banned: boolean }

// Solo el owner y los admins ven esta pestaña; la API vuelve a comprobar el rol en cada acción
const ADMIN_TAB = { id: 'admin', label: 'Admin', icon: shieldIcon } as const

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <img src="/favicon.svg" alt="" className="size-7" />
      <span className="text-lg font-semibold">KnowMyHabits</span>
    </div>
  )
}

function App() {
  const [me, setMe] = useState<Me | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [confirm, setConfirm] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [tab, setTab] = useState<TabId | 'about' | 'legal'>('sleep')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // /auth/me responde si la sesión sigue activa y con qué rol
  useEffect(() => {
    api<Me>('/auth/me').then(setMe).catch(() => setMe(null))
  }, [])

  useEffect(() => {
    const refresh = () => { api<Me>('/auth/me').then(setMe).catch(() => setMe(null)) }
    window.addEventListener('session-changed', refresh)
    return () => window.removeEventListener('session-changed', refresh)
  }, [])

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      setMe(await api<Me>('/auth/me'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  // Tras crear la cuenta se inicia sesión sola: así no hay que escribir los datos dos veces
  async function register(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setLoading(true)
    try {
      const body = JSON.stringify({ username, password })
      await api('/auth/register', { method: 'POST', body })
      await api('/auth/login', { method: 'POST', body })
      setPassword('')
      setConfirm('')
      setAccepted(false)
      setMode('login')
      setMe(await api<Me>('/auth/me'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta')
    } finally {
      setLoading(false)
    }
  }

  function switchMode() {
    setMode(mode === 'login' ? 'register' : 'login')
    setError('')
    setConfirm('')
    setAccepted(false)
  }

  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }) } finally { setMe(null) }
  }

  function openPage(page: 'about' | 'legal') {
    setTab(page)
    window.scrollTo({ top: 0 })
  }

  // Las condiciones se pueden leer antes de iniciar sesión
  if ((me === null || me.banned) && tab === 'legal') return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-8">
      <button className="btn-secondary" onClick={() => setTab('sleep')}>← Volver</button>
      <Suspense fallback={<p className="text-sm text-page-ink/60">Cargando…</p>}>
        <LegalPage />
      </Suspense>
    </main>
  )

  const registering = mode === 'register'

  if (me === null) return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={registering ? register : login} className="panel w-full max-w-sm space-y-4 p-6! shadow-xl!">
        <Brand />
        <p className="text-sm text-muted">{registering ? 'Crea una cuenta para empezar a registrar tus hábitos.' : 'Inicia sesión para ver tus hábitos.'}</p>
        <label className="field-label">Usuario<input autoComplete="username" required maxLength={100} value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label className="field-label">Contraseña<input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 8 : undefined} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />{registering && <span className="text-xs font-normal text-muted">Entre 8 y 128 caracteres. No hay recuperación de contraseña: guárdala bien.</span>}</label>
        {registering && <label className="field-label">Repite la contraseña<input type="password" autoComplete="new-password" required maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>}
        {registering && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 min-h-0 shrink-0 p-0" />
            <span>Acepto los <button type="button" className="min-h-0 p-0 underline" onClick={() => openPage('legal')}>términos de uso y la política de privacidad</button>.</span>
          </label>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>{registering ? (loading ? 'Creando…' : 'Crear cuenta') : (loading ? 'Entrando…' : 'Iniciar sesión')}</button>
        <button type="button" className="min-h-0 w-full p-1 text-sm underline" onClick={switchMode}>{registering ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>
        <button type="button" className="min-h-0 w-full p-1 text-xs text-muted underline" onClick={() => openPage('legal')}>Privacidad y términos</button>
      </form>
    </main>
  )

  if (me.banned) return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-4 md:p-8">
      <Brand />
      <section className="panel space-y-2">
        <h2 className="text-lg font-semibold">Tu cuenta está suspendida</h2>
        <p className="text-sm">No puedes usar la app, pero tus datos siguen siendo tuyos: puedes descargarlos o borrar tu cuenta.</p>
      </section>
      <DataSection isOwner={false} onAccountDeleted={() => setMe(null)} />
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={logout}>Salir</button>
        <button className="btn-secondary" onClick={() => openPage('legal')}>Privacidad y términos</button>
      </div>
    </main>
  )

  const tabs = me.role === 'member' ? TABS : [...TABS, ADMIN_TAB]

  return (
    <div className="flex min-h-screen flex-col pb-16 md:pb-0">
      <header className="sticky top-0 z-10 border-b-4 border-accent bg-surface/90 text-ink backdrop-blur">
        <div className="mx-auto max-w-5xl px-4 md:px-8">
          <div className="flex items-center justify-between gap-4 py-3">
            <Brand />
            <button className="btn-secondary shrink-0" onClick={logout}>Salir</button>
          </div>
          <NavTabs tabs={tabs} current={tab} onSelect={setTab} layout="top" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">
        <Suspense fallback={<p className="text-sm text-page-ink/60">Cargando…</p>}>
          {tab === 'sleep' && <SleepPage />}
          {tab === 'workouts' && <WorkoutsPage />}
          {tab === 'meals' && <MealsPage />}
          {tab === 'body' && <BodyPage />}
          {tab === 'streaks' && <StreaksPage />}
          {tab === 'wallets' && <WalletsPage />}
          {tab === 'admin' && me.role !== 'member' && <AdminPage isOwner={me.role === 'owner'} />}
          {tab === 'settings' && <SettingsPage isOwner={me.role === 'owner'} onAccountDeleted={() => setMe(null)} />}
          {tab === 'about' && <AboutPage />}
          {tab === 'legal' && <LegalPage />}
        </Suspense>
      </main>
      <footer className="border-t border-page-ink/15 py-4 text-center text-xs text-page-ink/60">KnowMyHabits · tus hábitos, tus datos · <button className="min-h-0 p-1 underline" onClick={() => openPage('about')}>Acerca del proyecto</button> · <button className="min-h-0 p-1 underline" onClick={() => openPage('legal')}>Privacidad y términos</button></footer>
      <NavTabs tabs={tabs} current={tab} onSelect={setTab} layout="bottom" />
    </div>
  )
}

export default App
