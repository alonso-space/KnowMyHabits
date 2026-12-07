import Blocks from './components/Blocks.tsx'
import Nav from './components/Nav.tsx'
import { sections } from './content.ts'
import { useActiveSection } from './hooks/useActiveSection.ts'

// Fuera del componente para que la lista no cambie en cada render
const ids = sections.map((section) => section.id)

export default function App() {
  const activeId = useActiveSection(ids)

  return (
    <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[15rem_1fr] lg:gap-10">
      <aside className="p-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:py-8">
        <Nav sections={sections} activeId={activeId} />
      </aside>
      <main className="min-w-0 px-4 pb-24 lg:px-0 lg:py-8">
        <header className="orbit relative mb-12 overflow-hidden rounded border border-line px-6 py-10">
          <h1 className="relative text-3xl font-bold">Manual de KnowMyHabits</h1>
          <p className="relative mt-3 max-w-[60ch] text-muted">
            Comandos y pasos para levantar, respaldar, restaurar y desplegar la app.
          </p>
        </header>
        <div className="space-y-14">
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-6 space-y-4">
              <h2 id={`${section.id}-title`} className="text-2xl font-semibold">
                {section.title}
              </h2>
              {section.blocks.map((block, index) => (
                <Blocks key={index} block={block} />
              ))}
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
