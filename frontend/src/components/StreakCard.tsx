import flameIcon from '../assets/icons/flame.svg'
import Icon from './Icon'

export type Streak = {
  id_streak: number
  name: string
  description: string
  goal: string
  flame_color: string
  is_lit: boolean
  days: number
  checked_today: boolean
}

type StreakCardProps = { streak: Streak, onLight: (id: number) => void, onEdit: (streak: Streak) => void, onExtinguish: (id: number) => void, onDelete: (id: number) => void }

function StreakCard({ streak, onLight, onEdit, onExtinguish, onDelete }: StreakCardProps) {
  const { id_streak, name, description, goal, flame_color, is_lit, days, checked_today } = streak
  // Encendida: color elegido con brillo. Apagada: gris, sin brillo
  const flameStyle = is_lit ? { color: flame_color, filter: `drop-shadow(0 0 8px ${flame_color}99)` } : undefined
  return (
    <article className="panel flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className={`size-12 shrink-0 [&>span]:size-12 ${is_lit ? '' : 'text-muted opacity-50'}`} style={flameStyle}><Icon src={flameIcon} /></div>
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{name}</h3>
          <p className="text-sm text-muted">{is_lit ? `${days} ${days === 1 ? 'día' : 'días'}` : 'Apagada'}</p>
        </div>
      </div>
      {goal && <p className="text-sm"><span className="text-muted">Meta: </span>{goal}</p>}
      {description && <p className="text-sm whitespace-pre-wrap text-muted">{description}</p>}
      {is_lit && !checked_today && <p className="text-xs text-muted">Enciéndela hoy para no perderla.</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        {checked_today && is_lit
          ? <span className="self-center text-sm font-medium" style={{ color: flame_color }}>Encendida hoy ✓</span>
          : <button className="btn-primary" onClick={() => onLight(id_streak)}>{is_lit ? 'Encender hoy' : 'Encender de nuevo'}</button>}
        {is_lit && <button className="btn-secondary" onClick={() => onExtinguish(id_streak)}>Apagar</button>}
        <button className="btn-secondary" onClick={() => onEdit(streak)}>Editar</button>
        <button className="btn-danger ml-auto" onClick={() => onDelete(id_streak)}>Eliminar</button>
      </div>
    </article>
  )
}

export default StreakCard
