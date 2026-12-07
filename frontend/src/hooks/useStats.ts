import { useEffect, useState } from 'react'
import { api } from '../api'
import { daysAgo } from '../lib/dates'

// `version` cambia cuando la página guarda o borra algo, para volver a pedir las estadísticas
export function useStats<T>(path: string, days: number, version: number) {
  const [stats, setStats] = useState<T | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    api<T>(`${path}/stats?from=${daysAgo(days - 1)}`)
      .then((data) => { if (!cancelled) setStats(data) })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudieron cargar las estadísticas') })
    return () => { cancelled = true }
  }, [path, days, version])
  return { stats, error }
}
