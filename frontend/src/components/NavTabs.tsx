import Icon from './Icon'

export type Tab<Id extends string> = { id: Id, label: string, icon: string }

type NavTabsProps<Id extends string> = { tabs: readonly Tab<Id>[], current: Id, onSelect: (id: Id) => void, layout: 'top' | 'bottom' }

// 'top' va en el encabezado (escritorio) y 'bottom' es la barra fija del móvil
function NavTabs<Id extends string>({ tabs, current, onSelect, layout }: NavTabsProps<Id>) {
  const bottom = layout === 'bottom'
  return (
    <nav aria-label="Secciones" className={bottom ? 'fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface md:hidden' : 'hidden gap-1 md:flex'}>
      {tabs.map(({ id, label, icon }) => (
        <button key={id} className={`nav-tab aria-[current=page]:text-ink ${bottom ? 'flex-1 flex-col gap-0.5 rounded-none border-t-2 border-transparent py-2 text-xs aria-[current=page]:border-t-accent' : 'px-3 aria-[current=page]:bg-accent/10'}`} aria-current={current === id ? 'page' : undefined} onClick={() => onSelect(id)}>
          <Icon src={icon} />{label}
        </button>
      ))}
    </nav>
  )
}

export default NavTabs
