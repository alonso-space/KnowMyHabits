import type { Section } from '../content.ts'

type Props = { sections: Section[]; activeId: string }

export default function Nav({ sections, activeId }: Props) {
  return (
    <nav aria-label="Índice del manual" className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
      {sections.map((section) => {
        const active = section.id === activeId
        return (
          <a
            key={section.id}
            href={`#${section.id}`}
            aria-current={active ? 'location' : undefined}
            className={`rounded border-l-4 px-3 py-1.5 text-sm hover:bg-code focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal ${
              active ? 'border-signal bg-code font-semibold' : 'border-transparent text-muted'
            }`}
          >
            {section.title}
          </a>
        )
      })}
    </nav>
  )
}
