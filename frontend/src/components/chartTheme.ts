// Los colores salen de las variables CSS del tema, así los gráficos siguen el modo claro/oscuro y la personalización
export const chartColors = {
  chart: 'var(--color-chart)',
  muted: 'var(--color-muted)',
  accent: 'var(--color-accent)',
  line: 'var(--color-line)',
}

// Para categorías sin orden (tipos de ejercicio...). Paleta de Okabe-Ito: se distingue con daltonismo y se lee en claro y oscuro
export const categoryColors = ['#e69f00', '#56b4e9', '#009e73', '#cc79a7']

export const axisTick = { fill: chartColors.muted, fontSize: 11 }

export const tooltipStyle = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-line)',
  borderRadius: 6,
  color: 'var(--color-ink)',
  fontSize: 13,
}
