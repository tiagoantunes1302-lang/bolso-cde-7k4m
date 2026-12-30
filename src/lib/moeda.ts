export type Moeda = 'USD' | 'BRL' | 'PYG'
export const MOEDAS: Moeda[] = ['USD', 'BRL', 'PYG']
export const SIMBOLO: Record<Moeda, string> = { USD: 'US$', BRL: 'R$', PYG: 'G$' }
/** Quanto vale 1 dólar. */
export interface Taxas { brl: number; pyg: number }

/**
 * Lê o preço como a pessoa digita, com vírgula ou ponto: "1.299,90", "1,299.90", "1299,9", "7.500.000".
 * Um separador só, seguido de três dígitos, é milhar. Guarani não tem centavos.
 */
export function lerPreco(txt: string, moeda: Moeda): number | null {
  const s = txt.replace(/US\$|R\$|G\$|\$|₲|\s/gi, '')
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(s)) return null
  let limpo: string
  if (moeda === 'PYG') limpo = /[.,]\d{1,2}$/.test(s) && s.split(/[.,]/).length > 2 ? s.replace(/[.,]\d{1,2}$/, '') : s
  else {
    const ult = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'))
    if (ult < 0) limpo = s
    else {
      const sep = s[ult]!
      const repetido = s.indexOf(sep) !== ult
      const misturado = s.includes(sep === ',' ? '.' : ',')
      const depois = s.length - ult - 1
      const ehMilhar = repetido || (!misturado && depois === 3 && !/^0?[.,]/.test(s))
      limpo = ehMilhar ? s : `${s.slice(0, ult).replace(/[.,]/g, '')}D${s.slice(ult + 1)}`
    }
  }
  const n = Number(limpo.replace(/[.,]/g, '').replace('D', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  return moeda === 'PYG' ? Math.round(n) : Math.round(n * 100) / 100
}

export function converter(valor: number, de: Moeda, para: Moeda, t: Taxas): number {
  if (de === para) return valor
  const usd = de === 'USD' ? valor : de === 'BRL' ? valor / t.brl : valor / t.pyg
  return para === 'USD' ? usd : para === 'BRL' ? usd * t.brl : usd * t.pyg
}

export function formatar(valor: number, moeda: Moeda): string {
  const casas = moeda === 'PYG' || (Number.isInteger(valor) && moeda === 'USD') ? 0 : 2
  return `${SIMBOLO[moeda]} ${valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}`
}

export function doisTotais(usd: number, t: Taxas): string {
  return `${formatar(Math.round(usd * 100) / 100, 'USD')} ou ${formatar(usd * t.brl, 'BRL')}`
}
