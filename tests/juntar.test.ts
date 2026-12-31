import { expect, it } from 'vitest'
import { maisBaratos } from '../src/lib/barato.ts'
import type { Preco, Produto } from '../src/lib/db.ts'
import { juntar } from '../src/lib/juntar.ts'

const p = (id: string, lat: number, lon: number) => ({ id, lat, lon })
const ids = (g: { id: string }[][]) => g.map((x) => x.map((y) => y.id).join(''))
it('lojas no mesmo ponto ficam num cartão só em qualquer zoom; vizinhas se separam ao aproximar', () => {
  const l = [p('a', -25.5106, -54.6097), p('b', -25.5106, -54.6097), p('c', -25.5106, -54.6091)]
  expect(ids(juntar(l, 15))).toEqual(['abc'])
  expect(ids(juntar(l, 19))).toEqual(['ab', 'c'])
})
it('mais barato: vale o empate e só o que falta comprar', () => {
  const pr = (id: string, comprado = false) => ({ id, naLista: true, comprado }) as Produto
  const x = (lojaId: string, valor: number) => ({ lojaId, valor }) as Preco
  const r = maisBaratos([pr('1'), pr('2'), pr('3', true), pr('4')], new Map([['1', [x('A', 10), x('B', 10), x('C', 11)]], ['2', [x('A', 9), x('C', 8)]], ['3', [x('B', 1)]]]), (q) => q.valor)
  expect([...r]).toEqual([['A', ['1']], ['B', ['1']], ['C', ['2']]])
})
