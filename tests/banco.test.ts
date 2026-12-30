import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { exportarBackup, gerarCsv, importarBackup } from '../src/lib/backup.ts'
import { atualizarBase, db, juntarLojas, mudarLoja, salvarPreco } from '../src/lib/db.ts'
import type { ArquivoLojas, LojaBase } from '../src/lib/lojas.ts'

const loja = (id: string, nome: string): LojaBase => ({ id, nome, categoria: 'outras', lat: -25.51, lon: -54.61, endereco: null, semana: null, horarioTexto: null, telefone: null, whatsapp: null, site: null, instagram: null, registro: null, fonte: 'osm', link: null, slug: null, suspeita: false })
const arq = (versao: string, lojas: LojaBase[]): ArquivoLojas => ({ versao, geradoEm: '2026-12-30', cotacao: { data: '2026-12-30', fonteBrl: '', fontePyg: '', brl: 5, pyg: 6000 }, lojas })
const preco = { precoId: null, produto: 'iPhone 17', lojaId: 'a', valor: 900, moeda: 'USD' as const, variacao: '', obs: '', foto: null }

beforeEach(async () => { await db.delete(); await db.open(); await atualizarBase(arq('1', [loja('a', 'A'), loja('b', 'B'), loja('c', 'C')])) })

describe('banco', () => {
  it('preço novo guarda o antigo no histórico e não duplica produto', async () => {
    await salvarPreco(preco)
    const p = await salvarPreco({ ...preco, produto: 'IPHONE  17', valor: 850 })
    expect(p.valor).toBe(850)
    expect(p.historico.map((h) => h.valor)).toEqual([900])
    expect(await db.produtos.count()).toBe(1)
    expect(await db.precos.count()).toBe(1)
  })
  it('atualizar as lojas preserva o que é meu, mesmo de loja que sumiu', async () => {
    await salvarPreco(preco)
    await mudarLoja('b', { obs: '2º andar', nome: 'B corrigida' })
    await atualizarBase(arq('2', [loja('b', 'B nova'), loja('d', 'D')]))
    const l = juntarLojas(await db.lojas.toArray(), await db.minhasLojas.toArray())
    expect(l.map((x) => x.id).sort()).toEqual(['a', 'b', 'd'])
    expect(l.find((x) => x.id === 'a')!.foraDaBase).toBe(true)
    expect(l.find((x) => x.id === 'b')).toMatchObject({ nome: 'B corrigida', obs: '2º andar', editada: true })
    expect(await db.precos.count()).toBe(1)
  })
  it('base vazia é recusada e nada muda', async () => { await expect(atualizarBase(arq('3', []))).rejects.toThrow(); expect(await db.lojas.count()).toBe(3) })
  it('backup inválido não mexe em nada', async () => { await salvarPreco(preco); await expect(importarBackup('{"app":"x"}')).rejects.toThrow(/não é um backup/); expect(await db.precos.count()).toBe(1) })
  it('backup vai e volta igual', async () => {
    await salvarPreco(preco)
    const antes = [await db.produtos.toArray(), await db.precos.toArray()]
    const txt = await (await exportarBackup()).text()
    await db.produtos.clear(); await db.precos.clear()
    await importarBackup(txt)
    expect([await db.produtos.toArray(), await db.precos.toArray()]).toEqual(antes)
  })
  it('CSV com vírgula decimal e sem fórmula escondida', async () => {
    await salvarPreco({ ...preco, produto: '=SOMA(A1)', valor: 9.5, obs: 'a;b' })
    const csv = gerarCsv(await db.produtos.toArray(), await db.precos.toArray(), new Map(), { brl: 5, pyg: 6000 })
    expect(csv).toContain("'=SOMA(A1)")
    expect(csv).toContain(';9,50;USD;9,50;47,50;')
    expect(csv).toContain('"a;b"')
  })
})
