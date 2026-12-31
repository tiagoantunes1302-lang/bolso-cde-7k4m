import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { LEVAS, LOJAS, PERFUMES } from '../src/lib/pacote.ts'
import { lerHorarioOsm } from '../src/lib/horario.ts'

it('pacote: 22 perfumes, sem preço repetido, em ordem, e toda loja existe', () => {
  const base = new Set((JSON.parse(readFileSync('public/dados/lojas.json', 'utf8')) as { lojas: { id: string }[] }).lojas.map((l) => l.id))
  const osm = [...readFileSync('src/lib/pacote.ts', 'utf8').matchAll(/(\w+): '(osm:[^']+)'/g)].map((m) => [m[1]!, m[2]!] as const)
  expect(osm).toHaveLength(9)
  for (const [, id] of osm) expect(base.has(id), id).toBe(true)
  const lojas = new Set([...Object.keys(LOJAS), ...osm.map(([k]) => k)])
  expect(PERFUMES).toHaveLength(22)
  const usadas = new Set<string>()
  for (const p of PERFUMES) {
    const chaves = p.precos.map(([l, , , v]) => `${l}|${v ?? ''}`)
    expect(new Set(chaves).size, p.nome).toBe(chaves.length)
    expect(p.precos.map((x) => x[1])).toEqual(p.precos.map((x) => x[1]).toSorted((a, b) => a - b))
    for (const [l] of p.precos) { expect(lojas.has(l), l).toBe(true); usadas.add(l) }
  }
  for (const l of LEVAS.flatMap((v) => v.lojas ?? [])) { expect(lojas.has(l), l).toBe(true); usadas.add(l) }
  expect([...lojas].filter((l) => !usadas.has(l))).toEqual([])
  for (const l of Object.values(LOJAS)) if (l.horario) expect(lerHorarioOsm(l.horario), l.nome).not.toBeNull()
})
