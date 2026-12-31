import type { Loja, Preco, Produto } from './db.ts'
import { distanciaM, type Ponto } from './geo.ts'
import { converter, formatar, type Moeda, type Taxas } from './moeda.ts'

/** Ponto que eu guardo para saber voltar. Mora junto das minhas lojas, então vai no backup e no mapa. */
export const PAREI = 'meu:parei'

const arred = (n: number) => Math.round(n * 100) / 100

/** Quanto se economiza em relação ao Brasil, em reais. Negativo: lá é mais caro. */
export function economia(brasil: number, usd: number, t: Taxas): { reais: number; pct: number } {
  const reais = arred(brasil - usd * t.brl)
  return { reais, pct: Math.round((reais / brasil) * 100) }
}

/**
 * Metade do que passa da cota. A cota é de cada pessoa e um produto não se divide entre duas:
 * por isso o que um item sozinho passa também conta, mesmo com mais gente.
 */
export function imposto(unidades: { usd: number; qtd: number }[], cota: number, pessoas: number): number {
  const total = unidades.reduce((s, u) => s + u.usd * u.qtd, 0)
  const sozinhos = unidades.reduce((s, u) => s + Math.max(0, u.usd - cota) * u.qtd, 0)
  return arred(Math.max(0, total - cota * pessoas, sozinhos) * 0.5)
}

export interface Conta {
  total: number; gasto: number; falta: number; semPreco: number; economia: number; comBrasil: number
  porLoja: Map<string, number>; unidades: { usd: number; qtd: number }[]
}
/** A conta da lista. Produto comprado vale o que foi pago, se eu disse quanto. */
export function fazerConta(itens: Produto[], precoDe: (p: Produto) => Preco | undefined, t: Taxas): Conta {
  const c: Conta = { total: 0, gasto: 0, falta: 0, semPreco: 0, economia: 0, comBrasil: 0, porLoja: new Map(), unidades: [] }
  for (const p of itens) {
    const x = precoDe(p)
    const v = (p.comprado && p.pago) || x
    if (!v) { c.semPreco++; continue }
    const usd = converter(v.valor, v.moeda, 'USD', t)
    const soma = usd * p.qtd
    c.total += soma
    if (p.comprado) c.gasto += soma
    else c.falta += soma
    if (x) c.porLoja.set(x.lojaId, (c.porLoja.get(x.lojaId) ?? 0) + soma)
    if (p.brasil) { c.economia += economia(p.brasil, usd, t).reais * p.qtd; c.comBrasil++ }
    c.unidades.push({ usd, qtd: p.qtd })
  }
  return c
}

/** A loja onde anotei preço de mais coisas da lista. Empate: a mais barata. */
export function lojaUnica(itens: Produto[], precos: Map<string, Preco[]>, emUsd: (p: Preco) => number): { lojaId: string; quantos: number; usd: number } | null {
  const soma = new Map<string, { quantos: number; usd: number }>()
  for (const p of itens) {
    const menor = new Map<string, number>()
    for (const x of precos.get(p.id) ?? []) menor.set(x.lojaId, Math.min(menor.get(x.lojaId) ?? Infinity, emUsd(x)))
    for (const [l, v] of menor) { const s = soma.get(l) ?? { quantos: 0, usd: 0 }; soma.set(l, { quantos: s.quantos + 1, usd: s.usd + v * p.qtd }) }
  }
  const m = [...soma].toSorted((a, b) => b[1].quantos - a[1].quantos || a[1].usd - b[1].usd)[0]
  return m && m[1].quantos > 1 ? { lojaId: m[0], ...m[1] } : null
}

type ComLugar = { lat: number | null; lon: number | null }
const lugar = (l: ComLugar): Ponto => ({ lat: l.lat!, lon: l.lon! })
export function tamanhoCaminho(ordem: ComLugar[], inicio: Ponto | null): number {
  let s = 0
  let de = inicio
  for (const l of ordem) { if (l.lat === null || l.lon === null) continue; if (de) s += distanciaM(de, lugar(l)); de = lugar(l) }
  return s
}
/** Ordem que anda menos, em linha reta: vai sempre à mais próxima e depois desfaz os cruzamentos. Sem local vai para o fim. */
export function roteiro<T extends ComLugar>(lojas: T[], inicio: Ponto): T[] {
  const faltam = lojas.filter((l) => l.lat !== null && l.lon !== null)
  let ordem: T[] = []
  let de = inicio
  while (faltam.length) {
    let k = 0
    for (let i = 1; i < faltam.length; i++) if (distanciaM(de, lugar(faltam[i]!)) < distanciaM(de, lugar(faltam[k]!))) k = i
    const [x] = faltam.splice(k, 1)
    ordem.push(x!)
    de = lugar(x!)
  }
  for (let mudou = true, voltas = 0; mudou && voltas < 30; voltas++) {
    mudou = false
    for (let i = 0; i < ordem.length - 1; i++)
      for (let j = i + 1; j < ordem.length; j++) {
        const nova = [...ordem.slice(0, i), ...ordem.slice(i, j + 1).reverse(), ...ordem.slice(j + 1)]
        if (tamanhoCaminho(nova, inicio) < tamanhoCaminho(ordem, inicio) - 0.5) { ordem = nova; mudou = true }
      }
  }
  return [...ordem, ...lojas.filter((l) => l.lat === null || l.lon === null)]
}

export function textoLista(itens: Produto[], precoDe: (p: Produto) => Preco | undefined, lojas: Map<string, Loja>, c: Conta, t: Taxas): string {
  const linhas = itens.map((p) => {
    const x = precoDe(p)
    const v = (p.comprado && p.pago) || x
    return `${p.comprado ? '✓' : '-'} ${p.qtd > 1 ? `${p.qtd}x ` : ''}${p.nome}${v ? `: ${formatar(v.valor, v.moeda)}` : ': sem preço'}${x ? ` (${lojas.get(x.lojaId)?.nome ?? 'loja não identificada'})` : ''}`
  })
  return ['Minha lista de Ciudad del Este', ...linhas, `Total: ${formatar(arred(c.total), 'USD')} ou ${formatar(c.total * t.brl, 'BRL')}`].join('\n')
}
export function textoLoja(l: Loja): string {
  return [l.nome, l.endereco, l.telefone, l.lat !== null && l.lon !== null ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}` : null].filter(Boolean).join('\n')
}

export interface ItemConferir { id: string; grupo: 'sair' | 'pagar'; texto: string; feito: boolean }
const item = (grupo: ItemConferir['grupo'], textos: string[]): ItemConferir[] => textos.map((texto, i) => ({ id: `${grupo}${i}`, grupo, texto, feito: false }))
export const CONFERIR: ItemConferir[] = [
  ...item('sair', ['Documento de identidade', 'Abrir o app em modo avião e ver se funciona', 'Fazer uma cópia de segurança do app', 'Carregador ou bateria extra', 'Avisar o banco, se for usar cartão']),
  ...item('pagar', ['Confirmar o valor final e a moeda', 'Ligar e testar o produto', 'Conferir modelo, cor e memória', 'Ver se o número da caixa é o mesmo do aparelho', 'Perguntar da garantia e da troca', 'Pedir a nota']),
]

export const FRASES: { pt: string; es: string }[] = [
  { pt: 'Quanto custa?', es: '¿Cuánto cuesta?' },
  { pt: 'Qual é o preço em dólar?', es: '¿Cuál es el precio en dólares?' },
  { pt: 'A quanto está o real?', es: '¿A cuánto está el real?' },
  { pt: 'Tem desconto pagando em dinheiro?', es: '¿Hay descuento si pago en efectivo?' },
  { pt: 'Aceita cartão? Cobra a mais?', es: '¿Aceptan tarjeta? ¿Tiene recargo?' },
  { pt: 'Aceita Pix?', es: '¿Aceptan Pix?' },
  { pt: 'É original?', es: '¿Es original?' },
  { pt: 'É novo e lacrado?', es: '¿Es nuevo y está sellado?' },
  { pt: 'Posso testar antes de pagar?', es: '¿Puedo probarlo antes de pagar?' },
  { pt: 'Tem garantia? De quanto tempo?', es: '¿Tiene garantía? ¿De cuánto tiempo?' },
  { pt: 'Posso trocar se tiver defeito?', es: '¿Puedo cambiarlo si tiene algún defecto?' },
  { pt: 'Preciso da nota, por favor.', es: 'Necesito la factura, por favor.' },
  { pt: 'Fazem blindagem de celular, com película na frente, atrás e nas laterais?', es: '¿Hacen blindaje de celular, con lámina adelante, atrás y a los costados?' },
  { pt: 'Que horas vocês fecham?', es: '¿A qué hora cierran?' },
  { pt: 'Onde fica esta loja?', es: '¿Dónde queda esta tienda?' },
  { pt: 'Onde fica o banheiro?', es: '¿Dónde está el baño?' },
  { pt: 'Só estou olhando, obrigado.', es: 'Solo estoy mirando, gracias.' },
]
export type Dinheiro = { valor: number; moeda: Moeda }
