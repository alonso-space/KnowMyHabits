import type { Block } from '../content.ts'
import CopyButton from './CopyButton.tsx'
import Inline from './Inline.tsx'

const CODE_TEXT = 'font-mono text-sm whitespace-pre-wrap [overflow-wrap:anywhere]'

function CodeBox({ code }: { code: string }) {
  return (
    <div className="flex items-start gap-3 rounded border border-line bg-code p-3">
      <code className={`${CODE_TEXT} min-w-0 flex-1`}>{code}</code>
      <CopyButton text={code} />
    </div>
  )
}

export default function Blocks({ block }: { block: Block }) {
  switch (block.type) {
    case 'text':
      return (
        <p className="max-w-[72ch] leading-relaxed">
          <Inline text={block.text} />
        </p>
      )
    case 'code':
      return <CodeBox code={block.code} />
    case 'commands':
      return (
        <div className="divide-y divide-line rounded border border-line bg-surface">
          {block.items.map((item) => (
            <div key={item.description} className="grid gap-2 p-3 md:grid-cols-[14rem_1fr] md:gap-4">
              <p className="text-sm text-muted">{item.description}</p>
              <div className="flex items-start gap-3">
                <code className={`${CODE_TEXT} min-w-0 flex-1`}>{item.command}</code>
                <CopyButton text={item.command} />
              </div>
            </div>
          ))}
        </div>
      )
    case 'steps':
      return (
        <ol className="max-w-[72ch] list-decimal space-y-4 pl-6 marker:text-accent">
          {block.items.map((item) => (
            <li key={item.text} className="pl-1 leading-relaxed">
              <Inline text={item.text} />
              {item.code && (
                <div className="mt-2">
                  <CodeBox code={item.code} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )
    case 'note': {
      const warning = block.tone === 'warning'
      return (
        <div className={`max-w-[72ch] rounded border-l-4 bg-surface p-3 ${warning ? 'border-signal' : 'border-teal'}`}>
          <p className="leading-relaxed">
            <strong>{warning ? 'Cuidado: ' : 'Consejo: '}</strong>
            <Inline text={block.text} />
          </p>
        </div>
      )
    }
    case 'table':
      return (
        <div className="overflow-x-auto rounded border border-line bg-surface">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {block.head.map((cell) => (
                  <th key={cell} scope="col" className="p-3 font-semibold">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {block.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) => (
                    <td key={index} className="p-3 align-top leading-relaxed">
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'problems':
      return (
        <dl className="max-w-[72ch] divide-y divide-line rounded border border-line bg-surface">
          {block.items.map((item) => (
            <div key={item.symptom} className="p-3">
              <dt className="font-semibold">
                <Inline text={item.symptom} />
              </dt>
              <dd className="mt-1 leading-relaxed text-muted">
                <Inline text={item.fix} />
              </dd>
            </div>
          ))}
        </dl>
      )
  }
}
