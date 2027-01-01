export type Currency = 'CLP' | 'USD' | 'EUR'

const DECIMALS: Record<Currency, number> = { CLP: 0, USD: 2, EUR: 2 }

export function formatMoney(minor: number, currency: Currency): string {
  return new Intl.NumberFormat('es-CL', { style: 'currency', currency }).format(minor / 10 ** DECIMALS[currency])
}

// Pasa lo escrito a la unidad mínima. En CLP el punto separa miles: "1.500" son mil quinientos
export function toMinorUnits(text: string, currency: Currency): number | null {
  const value = text.trim()
  if (DECIMALS[currency] === 0) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(value)) return null
    return Number(value.replaceAll('.', '')) || null
  }
  if (!/^\d+([.,]\d{1,2})?$/.test(value)) return null
  return Math.round(Number(value.replace(',', '.')) * 100) || null
}
