import { useState } from 'react'
import Icon from './Icon'

export type Tab<Id extends string> = { id: Id, label: string, icon: string }

type NavTabsProps<Id extends string> = { tabs: readonly Tab<Id>[], current: Id, onSelect: (id: Id) => void, layout: 'top' | 'bottom' }

// En móvil se mantienen tres accesos directos y el resto queda en «Más».
const MOBILE_VISIBLE_TABS = 3

function NavTabs<Id extends string>({ tabs, current, onSelect, layout }: NavTabsProps<Id>) {
  const [moreOpen, setMoreOpen] = useState(false)
  const bottom = layout === 'bottom'
  const visibleTabs = bottom ? tabs.slice(0, MOBILE_VISIBLE_TABS) : tabs
  const moreTabs = bottom ? tabs.slice(MOBILE_VISIBLE_TABS) : []
  const currentIsInMore = moreTabs.some(({ id }) => id === current)

  function selectTab(id: Id) {
    onSelect(id)
    setMoreOpen(false)
  }

  if (!bottom) {
    return (
      <nav aria-label="Secciones" className="hidden flex-wrap items-center gap-1 pb-2 md:flex">
        {tabs.map(({ id, label, icon }) => (
          <button key={id} className="nav-tab shrink-0 whitespace-nowrap rounded-lg px-3 py-2 aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink" aria-current={current === id ? 'page' : undefined} onClick={() => selectTab(id)}>
            <Icon src={icon} />{label}
          </button>
        ))}
      </nav>
    )
  }

  return (
    <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface md:hidden">
      {visibleTabs.map(({ id, label, icon }) => (
        <button key={id} className="nav-tab flex min-w-0 flex-1 flex-col gap-0.5 rounded-none border-t-4 border-transparent py-2 text-xs aria-[current=page]:border-t-accent aria-[current=page]:bg-accent/20 aria-[current=page]:text-ink" aria-current={current === id ? 'page' : undefined} onClick={() => selectTab(id)}>
          <Icon src={icon} />{label}
        </button>
      ))}
      {moreTabs.length > 0 && (
        <div className="relative flex min-w-0 flex-1">
          <button className={`nav-tab flex w-full flex-col gap-0.5 rounded-none border-t-4 border-transparent py-2 text-xs ${currentIsInMore ? 'border-t-accent bg-accent/20 text-ink' : ''}`} aria-expanded={moreOpen} aria-haspopup="true" onClick={() => setMoreOpen((open) => !open)}>
            <span className="text-lg leading-4" aria-hidden="true">•••</span>
            {currentIsInMore ? moreTabs.find(({ id }) => id === current)?.label : 'Más'}
          </button>
          {moreOpen && (
            <div className="absolute bottom-full right-2 mb-2 flex w-52 flex-col rounded-xl border border-line bg-surface p-2 text-ink shadow-xl" aria-label="Más secciones">
              {moreTabs.map(({ id, label, icon }) => (
                <button key={id} className="nav-tab justify-start px-3 text-left aria-[current=page]:bg-accent aria-[current=page]:text-accent-ink" aria-current={current === id ? 'page' : undefined} onClick={() => selectTab(id)}>
                  <Icon src={icon} />{label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </nav>
  )
}

export default NavTabs
