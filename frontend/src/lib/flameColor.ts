import { HEX_COLOR } from './appearance'

export const DEFAULT_FLAME_COLOR = '#ff0000'

const STORAGE_KEY = 'kmh-last-flame-color'

// El último color con el que se creó una racha; si no hay uno válido guardado, rojo
export function loadLastFlameColor(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved && HEX_COLOR.test(saved) ? saved : DEFAULT_FLAME_COLOR
  } catch {
    return DEFAULT_FLAME_COLOR
  }
}

export function saveLastFlameColor(color: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, color)
  } catch {
    // Sin almacenamiento: la próxima racha vuelve a empezar en rojo
  }
}
