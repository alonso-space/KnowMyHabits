import { useState } from 'react'
import { parseTime } from '../lib/dates'

type TimeInputProps = { value: string, onChange: (time: string) => void }

// input type="time" muestra am/pm según el sistema y no se puede forzar; este acepta 24 h y am/pm
function TimeInput({ value, onChange }: TimeInputProps) {
  const [text, setText] = useState(value)
  const valid = parseTime(text) !== null
  return (
    <input
      type="text"
      inputMode="numeric"
      placeholder="HH:MM"
      aria-invalid={!valid}
      className={valid ? '' : 'border-red-400!'}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        const time = parseTime(e.target.value)
        if (time) onChange(time)
      }}
      onBlur={() => setText(parseTime(text) ?? value)}
    />
  )
}

export default TimeInput
