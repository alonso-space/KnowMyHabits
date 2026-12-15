import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'

type Role = 'owner' | 'admin' | 'member'

type AdminUser = {
  id_user: number
  username: string
  role: Role
  trusted: boolean
  banned_at: string | null
  registered_at: string
  can_ban: boolean
  can_unban: boolean
  can_delete: boolean
  can_set_role: boolean
}

// Un solo selector cubre lo asignable: «de confianza» es un admin que además puede borrar
const ROLE_CHOICES = [
  { value: 'member', label: 'Miembro' },
  { value: 'admin', label: 'Admin' },
  { value: 'trusted', label: 'Admin de confianza' },
] as const
type RoleChoice = (typeof ROLE_CHOICES)[number]['value']

const fetchUsers = () => api<AdminUser[]>('/admin/users')
const messageOf = (err: unknown, fallback: string) => err instanceof Error ? err.message : fallback

// Permite buscar sin importar mayúsculas ni tildes
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function roleChoice(user: AdminUser): RoleChoice {
  if (user.role !== 'admin') return 'member'
  return user.trusted ? 'trusted' : 'admin'
}

function roleLabel(user: AdminUser) {
  if (user.role === 'owner') return 'Propietario'
  return ROLE_CHOICES.find((choice) => choice.value === roleChoice(user))!.label
}

function CreateUserForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [created, setCreated] = useState('')
  const [busy, setBusy] = useState(false)

  async function createUser(event: FormEvent) {
    event.preventDefault()
    setError('')
    setCreated('')
    setBusy(true)
    try {
      await api('/admin/users', { method: 'POST', body: JSON.stringify({ username, password }) })
      setCreated(username)
      setUsername('')
      setPassword('')
      await onCreated()
    } catch (err) {
      setError(messageOf(err, 'No se pudo crear la cuenta'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel space-y-3">
      <h3 className="text-lg font-semibold">Crear usuario</h3>
      <form onSubmit={createUser} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="field-label">Usuario<input autoComplete="off" required maxLength={100} value={username} onChange={(e) => setUsername(e.target.value)} /></label>
        <label className="field-label">Contraseña inicial<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="btn-primary" disabled={busy}>{busy ? 'Creando…' : 'Crear'}</button>
      </form>
      <p className="text-xs text-muted">Entre 8 y 128 caracteres. Se crea como miembro: pásale la contraseña a la persona para que la cambie en Ajustes.</p>
      {error && <p className="error">{error}</p>}
      {created && <p role="status" className="text-sm">Cuenta «{created}» creada.</p>}
    </section>
  )
}

function AdminPage({ isOwner }: { isOwner: boolean }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => {
    fetchUsers().then(setUsers).catch((err) => setError(messageOf(err, 'No se pudo cargar la lista')))
  }, [])

  async function reload() {
    setUsers(await fetchUsers())
  }

  function stopDeleting() {
    setDeleting(null)
    setPassword('')
  }

  // Tras cada acción se pide la lista de nuevo: los botones reflejan lo que el servidor permite ahora, no lo que se vio al cargar
  async function run(task: () => Promise<unknown>) {
    setError('')
    try {
      await task()
      stopDeleting()
      await reload()
    } catch (err) {
      setError(messageOf(err, 'No se pudo completar la acción'))
      await reload().catch(() => undefined)
    }
  }

  const toggleBan = (user: AdminUser) => run(() => api(`/admin/users/${user.id_user}/${user.banned_at ? 'unban' : 'ban'}`, { method: 'POST' }))
  const removeUser = (user: AdminUser) => run(() => api(`/admin/users/${user.id_user}`, { method: 'DELETE', body: JSON.stringify({ password }) }))
  const changeRole = (user: AdminUser, choice: RoleChoice) => run(() => api(`/admin/users/${user.id_user}/role`, {
    method: 'PUT',
    body: JSON.stringify({ role: choice === 'member' ? 'member' : 'admin', trusted: choice === 'trusted' }),
  }))

  const matches = users?.filter((user) => normalize(user.username).includes(normalize(search.trim()))) ?? []

  return (
    <div className="space-y-6">
      <h2 className="page-title">Administración</h2>
      {isOwner && <CreateUserForm onCreated={reload} />}
      <section className="panel space-y-3">
        <h3 className="text-lg font-semibold">Usuarios{users && <span className="ml-2 text-sm font-normal text-muted">{users.length}</span>}</h3>
        {error && <p className="error">{error}</p>}
        {users === null && !error && <p className="text-sm text-muted">Cargando…</p>}
        {users && <label className="field-label">Buscar por nombre<input type="search" autoComplete="off" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); stopDeleting() }} /></label>}
        {users && matches.length === 0 && <p role="status" className="text-sm text-muted">Ningún usuario coincide con «{search.trim()}».</p>}
        {users && matches.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">Usuarios de la instalación</caption>
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="pb-2 pr-3 font-medium">Usuario</th>
                  <th scope="col" className="pb-2 pr-3 font-medium">Rol</th>
                  <th scope="col" className="pb-2 pr-3 font-medium">Registro</th>
                  <th scope="col" className="pb-2 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((user) => (
                  <tr key={user.id_user} className="border-t border-line">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      {user.username}
                      {user.banned_at && <span className="ml-2 rounded-md border border-danger/40 px-1.5 py-0.5 text-xs font-normal text-danger">Baneado</span>}
                    </th>
                    <td className="py-2 pr-3">
                      {user.can_set_role
                        ? <select aria-label={`Rol de ${user.username}`} className="w-48" value={roleChoice(user)} onChange={(e) => changeRole(user, e.target.value as RoleChoice)}>
                          {ROLE_CHOICES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                        </select>
                        : roleLabel(user)}
                    </td>
                    <td className="py-2 pr-3 text-muted">{new Date(user.registered_at).toLocaleDateString('es-CL')}</td>
                    <td className="py-2">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {(user.banned_at ? user.can_unban : user.can_ban) && <button className="btn-secondary" onClick={() => toggleBan(user)}>{user.banned_at ? 'Desbanear' : 'Banear'}</button>}
                        {user.can_delete && deleting !== user.id_user && <button className="btn-danger" onClick={() => { setDeleting(user.id_user); setPassword('') }}>Borrar…</button>}
                        {user.can_delete && deleting === user.id_user && (
                          <>
                            <span className="text-xs">¿Borrar su cuenta y sus datos para siempre?</span>
                            <input type="password" autoComplete="current-password" aria-label="Tu contraseña para confirmar" placeholder="Tu contraseña" maxLength={128} className="w-40" value={password} onChange={(e) => setPassword(e.target.value)} />
                            <button className="btn-danger" disabled={!password} onClick={() => removeUser(user)}>Sí, borrar</button>
                            <button className="btn-secondary" onClick={stopDeleting}>Cancelar</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted">Los admins banean miembros; los admins de confianza también borran miembros ya baneados. Solo el propietario crea usuarios, cambia roles y borra a cualquier admin o miembro.</p>
      </section>
    </div>
  )
}

export default AdminPage
