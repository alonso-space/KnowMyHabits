export type Theme = 'system' | 'light' | 'dark'
export type ColorKey = 'chart' | 'accent' | 'page' | 'surface'
export type Appearance = { theme: Theme, colors: Record<ColorKey, string | null> }

export const DEFAULT_COLORS = { chart: '#802020', accent: '#ff0000' }

const STORAGE_KEY = 'kmh-appearance'
const THEMES: Theme[] = ['system', 'light', 'dark']
const COLOR_KEYS: ColorKey[] = ['chart', 'accent', 'page', 'surface']
export const HEX_COLOR = /^#[0-9a-f]{6}$/i
const DARK_INK = '#0f172a'
const LIGHT_INK = '#e6edf0'
const MIN_WHITE_CONTRAST = 3.5
const EMPTY_COLORS: Appearance['colors'] = { chart: null, accent: null, page: null, surface: null }

// Cada color personalizado pisa su variable CSS; fondo y contenedores además fijan el color del texto que va encima
const VARIABLES: Record<ColorKey, { color: string, ink?: string }> = {
  chart: { color: '--color-chart' },
  accent: { color: '--color-accent', ink: '--color-accent-ink' },
  page: { color: '--color-page', ink: '--color-page-ink' },
  surface: { color: '--color-surface', ink: '--color-ink' },
}

// Lo guardado puede estar corrupto o editado a mano: se valida campo por campo y se ignora lo inválido
export function loadAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    // Versión anterior: los colores iban sueltos en la raíz en vez de dentro de "colors"
    const source = saved?.colors ?? saved
    const colors = { ...EMPTY_COLORS }
    for (const key of COLOR_KEYS) colors[key] = HEX_COLOR.test(source?.[key]) ? source[key] : null
    return { theme: THEMES.includes(saved?.theme) ? saved.theme : 'system', colors }
  } catch {
    return { theme: 'system', colors: { ...EMPTY_COLORS } }
  }
}

// Texto oscuro sobre colores claros y claro sobre oscuros, para que siempre se lea
function inkFor(hex: string): string {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
  return 0.299 * red + 0.587 * green + 0.114 * blue > 150 ? DARK_INK : LIGHT_INK
}

// El acento es el fondo de los botones y de la pestaña activa. Se prefiere texto blanco mientras dé al menos 3,5:1 de contraste:
// sobre el rojo por defecto da 4:1 y se lee mejor que el negro, aunque este dé más (5,25:1). Con acentos claros
// (amarillo, naranja, verde...) el blanco se queda corto y se pasa a negro
function accentInkFor(hex: string): string {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return 1.05 / (luminance + 0.05) >= MIN_WHITE_CONTRAST ? '#ffffff' : '#000000'
}

export function applyAppearance({ theme, colors }: Appearance): void {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.dataset.theme = theme
  for (const key of COLOR_KEYS) {
    const { color, ink } = VARIABLES[key]
    const value = colors[key]
    if (value) {
      root.style.setProperty(color, value)
      if (ink) root.style.setProperty(ink, key === 'accent' ? accentInkFor(value) : inkFor(value))
    } else {
      root.style.removeProperty(color)
      if (ink) root.style.removeProperty(ink)
    }
  }
}

export function saveAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance))
  } catch {
    // Sin almacenamiento (modo privado, cuota llena): el cambio vale solo para esta sesión
  }
}

// Color que tiene hoy una variable (según el tema), para mostrarlo en el selector cuando no hay uno personalizado
export function currentColor(variable: string): string {
  const probe = document.createElement('div')
  probe.style.color = `var(${variable})`
  document.body.appendChild(probe)
  const [red, green, blue] = (getComputedStyle(probe).color.match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number)
  probe.remove()
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}
