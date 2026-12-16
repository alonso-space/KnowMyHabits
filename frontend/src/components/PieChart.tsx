import type { ReactNode } from 'react'
import { Cell, Pie, PieChart as ChartBase, ResponsiveContainer, Tooltip } from 'recharts'
import { tooltipStyle } from './chartTheme'

export type PieSlice = { label: string, value: number, color: string }

type PieChartProps = {
  title: string
  data: PieSlice[]
  formatValue: (value: number) => string
  emptyText: string
  note?: string
  action?: ReactNode
}

// La leyenda repite nombre, porcentaje y valor: el gráfico no depende solo del color
function PieChart({ title, data, formatValue, emptyText, note, action }: PieChartProps) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0)
  const percent = (value: number) => Math.round((value / total) * 100)
  return (
    <section className="panel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {total === 0 ? <p className="text-sm text-muted">{emptyText}</p> : (
        <div className="grid items-center gap-4 sm:grid-cols-2">
          <ResponsiveContainer width="100%" height={220}>
            <ChartBase>
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => `${formatValue(Number(value))} (${percent(Number(value))} %)`} />
              <Pie data={data} dataKey="value" nameKey="label" innerRadius={55} outerRadius={90} paddingAngle={2} stroke="var(--color-surface)" strokeWidth={2} isAnimationActive={false}>
                {data.map((slice) => <Cell key={slice.label} fill={slice.color} />)}
              </Pie>
            </ChartBase>
          </ResponsiveContainer>
          <ul className="space-y-2 text-sm">
            {data.map((slice) => (
              <li key={slice.label} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: slice.color }} />
                <span className="flex-1">{slice.label}</span>
                <span className="text-muted">{percent(slice.value)} % · {formatValue(slice.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {note && total > 0 && <p className="mt-3 text-xs text-muted">{note}</p>}
    </section>
  )
}

export default PieChart
