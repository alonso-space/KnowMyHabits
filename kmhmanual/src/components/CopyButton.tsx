import { useState } from 'react'

type Props = { text: string }

const LABELS = { idle: 'Copiar', copied: 'Copiado', failed: 'No se pudo copiar' } as const

export default function CopyButton({ text }: Props) {
  const [state, setState] = useState<keyof typeof LABELS>('idle')

  async function copy() {
    try {
      // Requiere HTTPS o localhost; en HTTP plano el navegador lo rechaza
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      setState('failed')
    }
    setTimeout(() => setState('idle'), 1500)
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="shrink-0 cursor-pointer rounded border border-line bg-surface px-2.5 py-1 text-sm text-accent hover:border-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
    >
      <span aria-live="polite">{LABELS[state]}</span>
    </button>
  )
}
