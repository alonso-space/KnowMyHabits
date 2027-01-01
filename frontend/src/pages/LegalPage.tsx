// Si cambias algo de esto, actualiza también LAST_UPDATE
const LAST_UPDATE = '22 de diciembre de 2026'
const REPO_URL = 'https://github.com/alonso-space/KnowMyHabits'

const PRIVACY = [
  {
    title: 'Qué datos se guardan',
    items: [
      'Tu nombre de usuario y tu contraseña, esta última solo como un hash que no permite leerla.',
      'Lo que registras: entrenamientos, sueño, rachas, alimentos (con su foto opcional), comidas, wallets con sus ingresos y gastos, peso y tu perfil corporal (estatura, fecha de nacimiento, sexo y nivel de actividad).',
      'Parte de eso es información sobre tu salud y tu cuerpo, así que registra solo lo que te sientas cómodo guardando. KnowMyHabits no pide correo, teléfono ni nombre real.',
    ],
  },
  {
    title: 'Para qué se usan',
    items: [
      'Para mostrarte tus propios registros, gráficos y estadísticas.',
      'La app no incluye publicidad ni analítica, y no envía tus datos a terceros.',
    ],
  },
  {
    title: 'Quién puede verlos',
    items: [
      'Las demás cuentas no pueden ver los tuyos.',
      'El propietario y los administradores ven la lista de cuentas: nombre de usuario, rol, fecha de registro y si está suspendida. No ven lo que registras.',
      'Quien administra el servidor donde está instalada la app tiene acceso técnico a la base de datos, igual que a sus copias de seguridad.',
    ],
  },
  {
    title: 'Dónde y por cuánto tiempo',
    items: [
      'Viven en la base de datos del servidor donde está instalada la app y se conservan mientras exista tu cuenta.',
      'Al borrar tu cuenta se eliminan de la base de datos. Las copias de seguridad que haya hecho quien administra el servidor no se modifican y pueden seguir conteniéndolos.',
      'Si superas un límite de intentos (por ejemplo, de inicio de sesión), la API anota tu dirección IP en sus registros.',
    ],
  },
  {
    title: 'Cookies y almacenamiento del navegador',
    items: [
      'Una cookie de sesión (kmh.sid), imprescindible para mantenerte con la sesión iniciada hasta 7 días. No sirve para rastrearte.',
      'Tu tema y tus colores se guardan solo en tu navegador. También recuerda allí el último color de llama que elegiste, como sugerencia para tu próxima racha.',
    ],
  },
  {
    title: 'Control de tus datos',
    items: [
      'Ver y descargar tus datos: Ajustes → Mis datos → Descargar mis datos.',
      'Corregir o borrar registros sueltos: desde cada sección de la app, según lo que permita cada una.',
      'Llevarlos a otra instalación: Ajustes → Importar datos acepta el archivo descargado y reemplaza lo que haya en la cuenta.',
      'Borrarlos: Ajustes → Mis datos → Borrar mi cuenta.',
      'Si tu cuenta está suspendida, puedes seguir iniciando sesión para descargar tus datos o borrarla.',
    ],
  },
] as const

const TERMS = [
  {
    title: 'Un proyecto personal en beta',
    items: [
      'KnowMyHabits es un proyecto personal y experimental. Se ofrece tal cual, sin garantía de que funcione sin errores, esté siempre disponible o conserve tus datos.',
      'Puede cambiar, interrumpirse o cerrarse en cualquier momento. Descarga una copia de tus datos de vez en cuando.',
    ],
  },
  {
    title: 'No es consejo de salud',
    items: ['El IMC, las calorías y las demás cifras son estimaciones orientativas y no reemplazan a un profesional de la salud.'],
  },
  {
    title: 'Tu cuenta',
    items: [
      'Eres responsable de tu contraseña. No hay recuperación: si la pierdes, pierdes el acceso.',
      'No intentes acceder a datos de otras personas, vulnerar la app ni saturarla. El propietario y los administradores pueden suspender o eliminar las cuentas que lo hagan.',
      'La app está pensada para personas mayores de edad.',
    ],
  },
  {
    title: 'Responsabilidad',
    items: [
      'El proyecto no se hace responsable de daños derivados de su uso, como pérdida de datos o decisiones tomadas con sus cifras.',
      'El código es abierto, bajo la licencia AGPL-3.0 del repositorio.',
    ],
  },
] as const

type Block = { title: string, items: readonly string[] }

function Section({ heading, blocks }: { heading: string, blocks: readonly Block[] }) {
  return (
    <>
      <h3 className="text-xl font-semibold">{heading}</h3>
      {blocks.map(({ title, items }) => (
        <section key={title} className="panel space-y-2">
          <h4 className="font-semibold">{title}</h4>
          <ul className="max-w-prose list-disc space-y-2 pl-5">
            {items.map((text) => <li key={text}>{text}</li>)}
          </ul>
        </section>
      ))}
    </>
  )
}

function LegalPage() {
  return (
    <div className="space-y-6">
      <h2 className="page-title">Privacidad y términos</h2>
      <p className="text-sm text-muted">Última actualización: {LAST_UPDATE}. Código del proyecto: <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline">GitHub</a>.</p>
      <Section heading="Política de privacidad" blocks={PRIVACY} />
      <Section heading="Términos de uso" blocks={TERMS} />
    </div>
  )
}

export default LegalPage
