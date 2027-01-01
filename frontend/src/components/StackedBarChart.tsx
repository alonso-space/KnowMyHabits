import { Bar, BarChart as ChartBase, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisTick, chartColors, tooltipStyle } from './chartTheme'

export type Series = { label: string, color: string, values: number[] }

type StackedBarChartProps = { title: string, labels: string[], series: Series[], formatValue: (value: number) => string }

// values[i] corresponde a labels[i]. Las claves son posiciones: un punto en una etiqueta rompería el dataKey de Recharts
function StackedBarChart({ title, labels, series, formatValue }: StackedBarChartProps) {
  const data = labels.map((label, day) => ({ label, ...Object.fromEntries(series.map((item, index) => [`s${index}`, item.values[day]])) }))
  return (
    <section className="panel">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ResponsiveContainer width="100%" height={260}>
        <ChartBase data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={chartColors.line} strokeDasharray="3 3" />
          <XAxis dataKey="label" tick={axisTick} stroke={chartColors.line} minTickGap={12} />
          <YAxis tick={axisTick} stroke={chartColors.line} tickFormatter={formatValue} width={80} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: chartColors.line, opacity: 0.4 }} formatter={(value, name) => (Number(value) > 0 ? [formatValue(Number(value)), name] : null)} separator=": " />
          <Legend />
          {series.map((item, index) => <Bar key={item.label} dataKey={`s${index}`} name={item.label} stackId="day" fill={item.color} isAnimationActive={false} />)}
        </ChartBase>
      </ResponsiveContainer>
    </section>
  )
}

export default StackedBarChart
