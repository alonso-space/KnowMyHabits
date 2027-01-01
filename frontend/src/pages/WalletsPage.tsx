import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../api'
import { chartColors } from '../components/chartTheme'
import PieChart from '../components/PieChart'
import RangeSelect from '../components/RangeSelect'
import StackedBarChart from '../components/StackedBarChart'
import TagManager from '../components/TagManager'
import type { Tag } from '../components/TagManager'
import { daysAgo, lastDays, shortDay } from '../lib/dates'
import { formatMoney, toMinorUnits } from '../lib/money'
import type { Currency } from '../lib/money'

type Wallet = { id_wallet: number, name: string, currency: Currency, balance: number }
type Transaction = { id_transaction: number, kind: 'income' | 'expense', amount: number, transaction_date: string, description: string, tag_ids: number[] }

const newMovement = () => ({ kind: 'expense', amount: '', transaction_date: daysAgo(0), description: '', tag_ids: [] as number[] })

function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [walletForm, setWalletForm] = useState({ name: '', currency: 'CLP' })
  const [form, setForm] = useState(newMovement)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [version, setVersion] = useState(0)
  const [days, setDays] = useState(30)
  const wallet = wallets.find((item) => item.id_wallet === selectedId) ?? wallets[0]
  const walletId = wallet?.id_wallet

  const showError = (err: unknown) => setError(err instanceof Error ? err.message : 'No se pudo completar')

  useEffect(() => {
    api<Wallet[]>('/wallets').then(setWallets).catch(showError)
    api<Tag[]>('/wallets/tags').then(setTags).catch(showError)
  }, [version])

  useEffect(() => {
    if (walletId === undefined) return
    // Si se cambia de wallet antes de que llegue la respuesta, la anterior se descarta
    let stale = false
    api<Transaction[]>(`/wallets/${walletId}/transactions`).then((rows) => { if (!stale) setTransactions(rows) }).catch(showError)
    return () => { stale = true }
  }, [walletId, version])

  async function run(action: () => Promise<void>) {
    setError('')
    setSaving(true)
    try {
      await action()
      setVersion((current) => current + 1)
    } catch (err) { showError(err) }
    setSaving(false)
  }

  function select(id: number) {
    if (id === walletId) return
    setTransactions([])
    setSelectedId(id)
  }

  function createWallet(event: FormEvent) {
    event.preventDefault()
    return run(async () => {
      const created = await api<Wallet>('/wallets', { method: 'POST', body: JSON.stringify(walletForm) })
      select(created.id_wallet)
      setWalletForm({ name: '', currency: 'CLP' })
    })
  }

  function addMovement(event: FormEvent) {
    event.preventDefault()
    const amount = toMinorUnits(form.amount, wallet.currency)
    if (amount === null) return setError('Monto inválido. Ejemplos: 1500 o 1.500 en CLP; 12,50 en USD o EUR.')
    return run(async () => {
      await api(`/wallets/${walletId}/transactions`, { method: 'POST', body: JSON.stringify({ ...form, amount, tag_ids: form.tag_ids.filter((id) => tags.some((tag) => tag.id_tag === id)) }) })
      setForm(newMovement())
    })
  }

  function removeWallet() {
    if (!window.confirm(`¿Eliminar "${wallet.name}" y todos sus movimientos?`)) return
    return run(async () => {
      await api(`/wallets/${walletId}`, { method: 'DELETE' })
      select(0)
    })
  }

  function removeMovement(id: number) {
    if (!window.confirm('¿Eliminar este movimiento?')) return
    return run(() => api(`/wallets/${walletId}/transactions/${id}`, { method: 'DELETE' }))
  }

  const sum = (rows: Transaction[]) => rows.reduce((total, row) => total + row.amount, 0)
  const expenses = transactions.filter((row) => row.kind === 'expense')
  // Las etiquetas no distinguen mayúsculas, igual que en la base
  const period = lastDays(days)
  const recent = expenses.filter((row) => row.transaction_date >= period[0] && row.transaction_date <= period[period.length - 1])
  // Un gasto con varias etiquetas suma su monto completo en cada una
  const tagsOf = (row: Transaction) => tags.filter((tag) => row.tag_ids.includes(tag.id_tag))
  const top = [
    ...tags.map((tag) => ({ label: tag.name, color: tag.color, rows: recent.filter((row) => row.tag_ids.includes(tag.id_tag)) })),
    { label: 'Sin etiqueta', color: chartColors.muted, rows: recent.filter((row) => tagsOf(row).length === 0) },
  ]
    .filter((group) => group.rows.length > 0)
    .sort((a, b) => sum(b.rows) - sum(a.rows))
  const slices = top.map((group) => ({ label: group.label, color: group.color, value: sum(group.rows) }))
  const series = top.map((group) => ({ label: group.label, color: group.color, values: period.map((date) => sum(group.rows.filter((row) => row.transaction_date === date))) }))

  return (
    <div className="space-y-6">
      <h2 className="page-title">Gastos</h2>
      {error && <p className="error">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-3">
        {wallets.map((item) => (
          <button key={item.id_wallet} className={item.id_wallet === walletId ? 'btn-primary' : 'btn-secondary'} onClick={() => select(item.id_wallet)}>
            {item.name}: {formatMoney(item.balance, item.currency)}
          </button>
        ))}
      </section>
      <form onSubmit={createWallet} className="panel grid gap-4 sm:grid-cols-3">
        <label className="field-label">Nueva wallet<input required maxLength={60} value={walletForm.name} onChange={(e) => setWalletForm({ ...walletForm, name: e.target.value })} /></label>
        <label className="field-label">Moneda<select value={walletForm.currency} onChange={(e) => setWalletForm({ ...walletForm, currency: e.target.value })}><option>CLP</option><option>USD</option><option>EUR</option></select></label>
        <button className="btn-primary self-end" disabled={saving}>Crear wallet</button>
      </form>
      <TagManager tags={tags} onChange={() => setVersion((current) => current + 1)} />
      {wallet && (
        <>
          <form onSubmit={addMovement} className="panel grid gap-4 sm:grid-cols-2">
            <label className="field-label">Tipo<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="expense">Gasto</option><option value="income">Ingreso</option></select></label>
            <label className="field-label">Monto ({wallet.currency})<input required inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
            <label className="field-label">Fecha<input required type="date" value={form.transaction_date} onChange={(e) => setForm({ ...form, transaction_date: e.target.value })} /></label>
            <label className="field-label">Descripción<input maxLength={100} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            {form.kind === 'expense' && (
              <fieldset className="sm:col-span-2">
                <legend>Etiquetas</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <label key={tag.id_tag} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 font-normal has-checked:border-accent has-checked:bg-accent/10">
                      <input type="checkbox" className="size-4 min-h-0 shrink-0 p-0" checked={form.tag_ids.includes(tag.id_tag)} onChange={(e) => setForm({ ...form, tag_ids: e.target.checked ? [...form.tag_ids, tag.id_tag] : form.tag_ids.filter((id) => id !== tag.id_tag) })} />
                      {tag.name}
                    </label>
                  ))}
                  {tags.length === 0 && <span className="text-sm text-muted">Crea una etiqueta para usarla aquí.</span>}
                </div>
              </fieldset>
            )}
            <button className="btn-primary self-end" disabled={saving}>Agregar</button>
          </form>
          <p>Total histórico · Ingresos: {formatMoney(sum(transactions) - sum(expenses), wallet.currency)} · Gastos: {formatMoney(sum(expenses), wallet.currency)}</p>
          <PieChart title="Gastos por etiqueta" data={slices} formatValue={(value) => formatMoney(value, wallet.currency)} emptyText="Sin gastos en este periodo." note={`Gastado en el periodo: ${formatMoney(sum(recent), wallet.currency)}. Un gasto con varias etiquetas cuenta completo en cada una; el porcentaje es sobre la suma de las etiquetas.`} action={<RangeSelect value={days} onChange={setDays} />} />
          {recent.length > 0 && <StackedBarChart title="Gastos por día y etiqueta" labels={period.map(shortDay)} series={series} formatValue={(value) => formatMoney(value, wallet.currency)} />}
          <section className="panel space-y-2">
            {transactions.map((row) => (
              <div key={row.id_transaction} className="flex items-center justify-between gap-2">
                <span>{shortDay(row.transaction_date)}/{row.transaction_date.slice(0, 4)} · {row.description || (row.kind === 'income' ? 'Ingreso' : 'Gasto')}{tagsOf(row).map((tag) => <span key={tag.id_tag} className="text-muted"> #{tag.name}</span>)}</span>
                <span className="flex items-center gap-2">
                  {row.kind === 'income' ? '+' : '−'}{formatMoney(row.amount, wallet.currency)}
                  <button className="btn-secondary" aria-label="Eliminar movimiento" disabled={saving} onClick={() => removeMovement(row.id_transaction)}>✕</button>
                </span>
              </div>
            ))}
            {transactions.length === 0 && <p className="text-muted">Sin movimientos todavía.</p>}
          </section>
          <button className="btn-secondary" disabled={saving} onClick={removeWallet}>Eliminar wallet “{wallet.name}”</button>
        </>
      )}
    </div>
  )
}

export default WalletsPage
