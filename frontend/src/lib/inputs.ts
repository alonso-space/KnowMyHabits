// Campos numéricos con estado de texto: "05" pasa a "5" (el cero inicial se descarta), pero "0.5" se respeta
export function withoutLeadingZeros(value: string): string {
  return value.replace(/^0+(?=\d)/, '')
}
