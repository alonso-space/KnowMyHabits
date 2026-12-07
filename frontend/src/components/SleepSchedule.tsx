import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDuration, shortDay } from '../lib/dates'
import { axisTick, chartColors, tooltipStyle } from './chartTheme'

type Night = { sleep_date: string, bedtime: string, wake_time: string, duration_minutes: number }
type Row = { label: string, offset: number, length: number, bedtime: string, wake_time: string, duration_minutes: number }

const DAY_MINUTES = 1440
// El eje empieza a las 18:00 para que una noche normal quede en una sola barra
const AXIS_START = 18 * 60
const AXIS_TICKS = [0, 360, 720, 1080, 1440]
const ROW_HEIGHT = 24

function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

function axisTime(minutes: number): string {
  const clock = (AXIS_START + minutes) % DAY_MINUTES
  return `${String(Math.floor(clock / 60)).padStart(2, '0')}:00`
}

function toRow(night: Night): Row {
  const offset = (toMinutes(night.bedtime) - AXIS_START + DAY_MINUTES) % DAY_MINUTES
  return { label: shortDay(night.sleep_date), offset, length: Math.min(night.duration_minutes, DAY_MINUTES - offset), bedtime: night.bedtime, wake_time: night.wake_time, duration_minutes: night.duration_minutes }
}

function ScheduleTooltip({ active, payload }: { active?: boolean, payload?: { payload: Row }[] }) {
  const row = active ? payload?.[0]?.payload : undefined
  if (!row) return null
  return (
    <div style={tooltipStyle} className="px-3 py-2">
      <p className="font-medium">{row.label}</p>
      <p>{row.bedtime} → {row.wake_time}</p>
      <p>{formatDuration(row.duration_minutes)}</p>
    </div>
  )
}

// Barras apiladas: una transparente hasta la hora de acostarse y otra con la duración
function SleepSchedule({ nights }: { nights: Night[] }) {
  const rows = nights.map(toRow)
  return (
    <section className="panel">
      <h2 className="mb-3 text-lg font-semibold">Horario de sueño</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">Sin noches en este periodo.</p> : (
        <ResponsiveContainer width="100%" height={rows.length * ROW_HEIGHT + 40}>
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 0 }} barCategoryGap={4}>
            <CartesianGrid horizontal={false} stroke={chartColors.line} strokeDasharray="3 3" />
            <XAxis type="number" orientation="top" domain={[0, DAY_MINUTES]} ticks={AXIS_TICKS} tickFormatter={axisTime} tick={axisTick} stroke={chartColors.line} />
            <YAxis type="category" dataKey="label" width={44} tick={axisTick} stroke={chartColors.line} interval={0} />
            <Tooltip content={<ScheduleTooltip />} cursor={{ fill: chartColors.line, opacity: 0.4 }} />
            <Bar dataKey="offset" stackId="night" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="length" stackId="night" fill={chartColors.chart} radius={4} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  )
}

export default SleepSchedule
