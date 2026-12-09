// Los colores salen de las variables CSS del tema, así los gráficos siguen el modo claro/oscuro y la personalización
export const chartColors = {
  chart: 'var(--color-chart)',
  muted: 'var(--color-muted)',
  accent: 'var(--color-accent)',
  line: 'var(--color-line)',
}

export const axisTick = { fill: chartColors.muted, fontSize: 11 }

export const tooltipStyle = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-line)',
  borderRadius: 6,
  color: 'var(--color-ink)',
  fontSize: 13,
}
