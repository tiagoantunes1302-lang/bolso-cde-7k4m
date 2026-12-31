import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { idLojaDe, INSPIRA, ORIGINAIS } from '../src/lib/inspiracao.ts'
import { LOJAS, OSM, PERFUMES } from '../src/lib/pacote.ts'

it('todo perfume pronto tem foto e original, e todo original tem foto e é usado', () => {
  expect(Object.keys(INSPIRA).sort()).toEqual(PERFUMES.map((x) => x.id).sort())
  for (const x of PERFUMES) expect(existsSync(`src/perfumes/${x.id}.webp`), x.id).toBe(true)
  for (const i of Object.values(INSPIRA)) expect(ORIGINAIS[i.de], i.de).toBeDefined()
  const usados = new Set(Object.values(INSPIRA).map((i) => i.de))
  for (const [id, o] of Object.entries(ORIGINAIS)) {
    expect(existsSync(`src/perfumes/original/${id}.webp`), id).toBe(true)
    expect(usados.has(id), id).toBe(true)
    if (o.onde) expect(o.onde[0] in LOJAS || o.onde[0] in OSM, idLojaDe(o.onde[0])).toBe(true)
  }
})
