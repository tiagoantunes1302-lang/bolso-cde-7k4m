import { describe, expect, it } from 'vitest'
import type { Preco, Produto } from '../src/lib/db.ts'
import { economia, fazerConta, imposto, lojaUnica, roteiro, tamanhoCaminho } from '../src/lib/viagem.ts'

const t = { brl: 5, pyg: 6000 }
const prod = (id: string, m: Partial<Produto> = {}): Produto => ({ id, nome: id, links: [], criadoEm: 0, naLista: true, qtd: 1, lojaId: null, comprado: false, ...m })
const preco = (produtoId: string, lojaId: string, valor: number): Preco => ({ id: produtoId + lojaId, produtoId, lojaId, valor, moeda: 'USD', variacao: '', obs: '', fotoId: null, em: 0, historico: [] })

describe('imposto', () => {
  it('dentro da cota não paga', () => expect(imposto([{ usd: 500, qtd: 1 }], 500, 1)).toBe(0))
  it('metade do que passa', () => expect(imposto([{ usd: 300, qtd: 2 }], 500, 1)).toBe(50))
  it('mais gente, mais cota', () => expect(imposto([{ usd: 300, qtd: 3 }], 500, 2)).toBe(0))
  it('um produto só não se divide entre duas cotas', () => expect(imposto([{ usd: 900, qtd: 1 }], 500, 2)).toBe(200))
})

it('economia pode ser negativa', () => {
  expect(economia(6000, 1000, t)).toEqual({ reais: 1000, pct: 17 })
  expect(economia(4000, 1000, t)).toEqual({ reais: -1000, pct: -25 })
})

it('a conta usa o que paguei no que já comprei', () => {
  const ps = new Map([['a', preco('a', 'x', 100)], ['b', preco('b', 'y', 50)]])
  const c = fazerConta([prod('a', { comprado: true, pago: { valor: 450, moeda: 'BRL' }, brasil: 600 }), prod('b', { qtd: 2 }), prod('c')], (p) => ps.get(p.id), t)
  expect(c).toMatchObject({ total: 190, gasto: 90, falta: 100, semPreco: 1, economia: 150, comBrasil: 1 })
  expect([...c.porLoja]).toEqual([['x', 90], ['y', 100]])
})

it('loja única: a que tem mais coisas, depois a mais barata', () => {
  const m = new Map([['a', [preco('a', 'x', 10), preco('a', 'y', 12), preco('a', 'z', 1)]], ['b', [preco('b', 'x', 10), preco('b', 'y', 5)]]])
  expect(lojaUnica([prod('a'), prod('b')], m, (p) => p.valor)).toEqual({ lojaId: 'y', quantos: 2, usd: 17 })
  expect(lojaUnica([prod('a')], m, (p) => p.valor)).toBeNull()
})

it('roteiro anda menos que a ordem dada, não perde loja e deixa sem local no fim', () => {
  const l = [3, 1, 4, 2].map((k) => ({ id: k, lat: -25.51, lon: -54.61 + k / 1000 }))
  const sem = { id: 9, lat: null, lon: null }
  const inicio = { lat: -25.51, lon: -54.61 }
  const r = roteiro([sem, ...l], inicio)
  expect(r.map((x) => x.id)).toEqual([1, 2, 3, 4, 9])
  expect(tamanhoCaminho(r, inicio)).toBeLessThan(tamanhoCaminho(l, inicio))
})
