const RANGES = [7, 14, 30]

type RangeSelectProps = { value: number, onChange: (days: number) => void }

function RangeSelect({ value, onChange }: RangeSelectProps) {
  return (
    <select aria-label="Periodo" className="w-auto!" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {RANGES.map((days) => <option key={days} value={days}>Últimos {days} días</option>)}
    </select>
  )
}

export default RangeSelect
