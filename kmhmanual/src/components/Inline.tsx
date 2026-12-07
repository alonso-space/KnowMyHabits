type Props = { text: string }

// Los fragmentos entre acentos graves se muestran como código; sin HTML crudo, así no hay nada que inyectar
export default function Inline({ text }: Props) {
  return (
    <>
      {text.split('`').map((part, index) =>
        index % 2 === 1 ? (
          <code key={index} className="rounded bg-code px-1.5 py-0.5 font-mono text-[0.9em] break-words">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  )
}
