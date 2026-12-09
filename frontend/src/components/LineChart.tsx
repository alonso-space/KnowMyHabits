import { CartesianGrid, Line, LineChart as ChartBase, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ChartPoint } from './BarChart'
import { axisTick, chartColors, tooltipStyle } from './chartTheme'

type LineChartProps = {
  title: string
  data: ChartPoint[]
  color: string
  formatValue: (value: number) => string
}

// A diferencia de las barras, el eje no parte en 0: así se ven cambios pequeños, como medio kilo
function LineChart({ title, data, color, formatValue }: LineChartProps) {
  return (
    <section className="panel">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ResponsiveContainer width="100%" height={220}>
        <ChartBase data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} stroke={chartColors.line} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.line} minTickGap={12} />
          <YAxis tick={axisTick} stroke={chartColors.line} domain={['dataMin - 1', 'dataMax + 1']} tickFormatter={(value) => String(Math.round(Number(value)))} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [formatValue(Number(value)), title]} separator=": " />
          <Line dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 3, fill: color }} connectNulls isAnimationActive={false} />
        </ChartBase>
      </ResponsiveContainer>
    </section>
  )
}

export default LineChart
