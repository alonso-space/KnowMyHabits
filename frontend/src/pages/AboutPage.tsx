const LINKS = [
  ['Código en GitHub', 'https://github.com/alonso-space/KnowMyHabits'],
  ['Mi portafolio', 'https://alonso-space.github.io/alonso-space/'],
] as const
const CONSIDERATIONS = [
  'Tus datos se guardan en el servidor donde está instalada la app. Las demás cuentas no pueden verlos, pero quien administra ese servidor sí puede acceder a la base de datos.',
  'El IMC y las calorías de mantenimiento son estimaciones orientativas y no reemplazan la opinión de un profesional de salud. La meta de calorías es solo para mayores de 18 años.',
  'Las rachas se basan en tu honestidad: la app no verifica que hayas cumplido.',
  'Por ahora no hay recuperación de contraseña, así que guárdala en un lugar seguro.',
]

function AboutPage() {
  return (
    <div className="space-y-6">
      <h2 className="page-title">Acerca del proyecto</h2>
      <section className="panel space-y-2">
        <h3 className="text-lg font-semibold">Propósito</h3>
        <p className="max-w-prose">KnowMyHabits sirve para conocer tus hábitos con datos: registras sueño, ejercicio, comidas y peso, mantienes rachas y ves en gráficos cómo vas, para mejorar de a poco.</p>
      </section>
      <section className="panel space-y-2">
        <h3 className="text-lg font-semibold">Consideraciones</h3>
        <ul className="max-w-prose list-disc space-y-2 pl-5">
          {CONSIDERATIONS.map((text) => <li key={text}>{text}</li>)}
        </ul>
      </section>
      <section className="flex flex-wrap gap-3">
        {LINKS.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="panel font-medium underline decoration-accent decoration-2 underline-offset-4">{label}</a>)}
      </section>
    </div>
  )
}

export default AboutPage
