const pad = (value: number) => String(value).padStart(2, '0')

// Fecha local AAAA-MM-DD; toISOString usa UTC y de noche en Chile ya daría el día siguiente
export function daysAgo(count: number): string {
  const date = new Date()
  date.setDate(date.getDate() - count)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Los últimos `count` días en orden cronológico; el último es hoy
export function lastDays(count: number): string[] {
  return Array.from({ length: count }, (_, index) => daysAgo(count - 1 - index))
}

export function shortDay(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null) return '—'
  return `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`
}

// Acepta "23:30", "2330", "7", "11:30 pm" o "7 am" y devuelve "HH:MM" en 24 h, o null si no es una hora
export function parseTime(text: string): string | null {
  const match = text.trim().toLowerCase().match(/^(\d{1,2})(?::?(\d{2}))?\s*(?:([ap])\.?\s*m\.?)?$/)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  const meridiem = match[3]
  if (minutes > 59) return null
  if (meridiem) {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (meridiem === 'p' ? 12 : 0)
  } else if (hours > 23) return null
  return `${pad(hours)}:${pad(minutes)}`
}
