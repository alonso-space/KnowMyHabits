export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, credentials: 'include', headers: { 'Content-Type': 'application/json', ...options.headers } })
  if (!response.ok) {
    // La sesión pudo vencer o la cuenta quedar suspendida: App vuelve a preguntar quién es
    if ((response.status === 401 || response.status === 403) && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-changed'))
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? body?.message ?? `Error ${response.status}`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
