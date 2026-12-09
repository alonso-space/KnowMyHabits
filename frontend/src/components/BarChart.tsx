import { Bar, BarChart as ChartBase, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisTick, chartColors, tooltipStyle } from './chartTheme'

// value null = día sin registro (no se dibuja barra)
export type ChartPoint = { label: string, value: number | null }

type BarChartProps = {
  title: string
  data: ChartPoint[]
  color: string
  formatValue: (value: number) => string
  average?: number | null
  averageLabel?: string
  target?: number | null
  targetLabel?: string
}

function BarChart({ title, data, color, formatValue, average = null, averageLabel = 'Promedio', target = null, targetLabel = 'Meta' }: BarChartProps) {
  return (
    <section className="panel">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-xs text-muted">
          {average !== null && <span>- - {averageLabel}: {formatValue(average)}</span>}
          {target !== null && <span className="ml-3" style={{ color: chartColors.accent }}>— {targetLabel}: {formatValue(target)}</span>}
        </p>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <ChartBase data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke={chartColors.line} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.line} minTickGap={12} />
          <YAxis tick={axisTick} stroke={chartColors.line} allowDecimals={false} />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: chartColors.line, opacity: 0.4 }}
            formatter={(value) => [formatValue(Number(value)), title]}
            separator=": "
          />
          {average !== null && <ReferenceLine y={average} stroke={chartColors.muted} strokeDasharray="4 4" />}
          {target !== null && <ReferenceLine y={target} stroke={chartColors.accent} />}
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </ChartBase>
      </ResponsiveContainer>
    </section>
  )
}

export default BarChart
