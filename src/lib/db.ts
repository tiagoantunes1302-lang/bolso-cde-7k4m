import Dexie, { type EntityTable } from 'dexie'
import type { Categoria } from './categorias.ts'
import type { Semana } from './horario.ts'
import type { ArquivoLojas, LojaBase } from './lojas.ts'
import type { Moeda } from './moeda.ts'
import { normalizar, novoId } from './texto.ts'

export interface Produto {
  id: string; nome: string; links: string[]; criadoEm: number
  naLista: boolean; qtd: number; lojaId: string | null; comprado: boolean
  /** Quanto custa no Brasil, em reais. */
  brasil?: number | null
  /** Até quanto quero pagar, e quanto paguei por unidade. */
  alvo?: { valor: number; moeda: Moeda } | null; pago?: { valor: number; moeda: Moeda } | null
}
export interface Preco {
  id: string; produtoId: string; lojaId: string; valor: number; moeda: Moeda; variacao: string; obs: string
  fotoId: string | null; em: number; historico: { valor: number; moeda: Moeda; em: number }[]
  /** De onde veio, quando não fui eu que vi na loja. Some quando eu mudo o preço. */
  origem?: 'compras-paraguai' | 'site-da-loja'
}
export interface Foto { id: string; blob: Blob }
/** O que eu mudei ou anotei numa loja. Fica separado da base e vale por cima dela. */
export interface MinhaLoja {
  lojaId: string
  minha: boolean
  nome?: string; categoria?: Categoria; endereco?: string | null; semana?: Semana | null; telefone?: string | null; whatsapp?: string | null
  lat?: number | null; lon?: number | null
  obs: string; queroPassar: boolean; ordem: number; visitada: boolean; link?: string | null; favorita?: boolean
  /** De onde veio a loja, quando não fui eu que cadastrei. */
  fonteTexto?: string
}
export interface Pendente { id: string; texto: string; url: string | null; nome: string; tipo: 'texto' | 'loja'; em: number }
export interface Kv { chave: string; valor: unknown }
export interface Arquivo { id: string; blob: Blob; versao: string }
export type LojaGuardada = LojaBase & { foraDaBase?: boolean }

export const db = new Dexie('cde-bolso') as Dexie & {
  lojas: EntityTable<LojaGuardada, 'id'>
  arquivos: EntityTable<Arquivo, 'id'>
  minhasLojas: EntityTable<MinhaLoja, 'lojaId'>
  produtos: EntityTable<Produto, 'id'>
  precos: EntityTable<Preco, 'id'>
  fotos: EntityTable<Foto, 'id'>
  pendentes: EntityTable<Pendente, 'id'>
  kv: EntityTable<Kv, 'chave'>
}
db.version(1).stores({
  // dados do site: trocados a cada atualização
  lojas: 'id', arquivos: 'id',
  // meus dados: nenhuma atualização mexe aqui
  minhasLojas: 'lojaId', produtos: 'id', precos: 'id, produtoId, lojaId', fotos: 'id', pendentes: 'id, em', kv: 'chave',
})

export type Loja = LojaGuardada & {
  minha: boolean; obs: string; queroPassar: boolean; ordem: number; visitada: boolean; editada: boolean; favorita: boolean; fonteTexto?: string
}

export function juntarLojas(base: LojaGuardada[], minhas: MinhaLoja[]): Loja[] {
  const por = new Map(minhas.map((m) => [m.lojaId, m]))
  const aplicar = (b: LojaGuardada, m: MinhaLoja | undefined): Loja => {
    const l: Loja = { ...b, minha: false, obs: '', queroPassar: false, ordem: 0, visitada: false, editada: false, favorita: false }
    if (!m) return l
    Object.assign(l, { minha: m.minha, obs: m.obs, queroPassar: m.queroPassar, ordem: m.ordem, visitada: m.visitada, favorita: m.favorita ?? false, fonteTexto: m.fonteTexto })
    for (const k of ['nome', 'categoria', 'endereco', 'semana', 'telefone', 'whatsapp', 'lat', 'lon', 'link'] as const)
      if (m[k] !== undefined) {
        ;(l as unknown as Record<string, unknown>)[k] = m[k]
        if (!m.minha) l.editada = true
      }
    if (m.lat != null) l.suspeita = false
    return l
  }
  const saida = base.map((b) => { const m = por.get(b.id); por.delete(b.id); return aplicar(b, m) })
  for (const m of por.values())
    if (m.nome)
      saida.push(aplicar({
        id: m.lojaId, nome: m.nome, categoria: 'outras', lat: null, lon: null, endereco: null, semana: null, horarioTexto: null, telefone: null,
        whatsapp: null, site: null, instagram: null, registro: null, fonte: 'osm', link: null, slug: null, suspeita: false,
      }, m))
  return saida
}

export async function mudarLoja(lojaId: string, muda: Partial<MinhaLoja>): Promise<void> {
  await db.transaction('rw', db.minhasLojas, async () => {
    const a = await db.minhasLojas.get(lojaId)
    await db.minhasLojas.put({ lojaId, minha: false, obs: '', queroPassar: false, ordem: Date.now(), visitada: false, ...a, ...muda })
  })
}

/** Troca a base de lojas. Loja que saiu da base, mas tem anotação minha, continua no app. */
export async function atualizarBase(arq: ArquivoLojas): Promise<void> {
  if (!Array.isArray(arq.lojas) || !arq.lojas.length) throw new Error('arquivo de lojas vazio')
  await db.transaction('rw', [db.lojas, db.minhasLojas, db.precos, db.produtos, db.kv], async () => {
    const novas = new Set(arq.lojas.map((l) => l.id))
    const usadas = new Set<string>([
      ...(await db.precos.toArray()).map((p) => p.lojaId), ...(await db.minhasLojas.toArray()).map((m) => m.lojaId),
      ...(await db.produtos.toArray()).flatMap((p) => p.lojaId ?? []),
    ])
    const manter = (await db.lojas.toArray()).filter((l) => !novas.has(l.id) && usadas.has(l.id)).map((l) => ({ ...l, foraDaBase: true }))
    await db.lojas.clear()
    await db.lojas.bulkPut([...arq.lojas, ...manter])
    await db.kv.put({ chave: 'versaoLojas', valor: arq.versao })
    await db.kv.put({ chave: 'geradoEm', valor: arq.geradoEm })
    await db.kv.put({ chave: 'cotacaoBase', valor: arq.cotacao })
  })
}

export async function acharOuCriarProduto(nome: string, extra: Partial<Produto> = {}): Promise<Produto> {
  return db.transaction('rw', db.produtos, async () => {
    const limpo = nome.replace(/\s+/g, ' ').trim()
    const igual = (await db.produtos.toArray()).find((p) => normalizar(p.nome) === normalizar(limpo))
    const { links = [], ...resto } = extra
    const p: Produto = igual
      ? { ...igual, ...resto, links: [...new Set([...igual.links, ...links])] }
      : { id: novoId(), nome: limpo, criadoEm: Date.now(), naLista: false, qtd: 1, lojaId: null, comprado: false, ...resto, links }
    await db.produtos.put(p)
    return p
  })
}

export interface NovoPreco { precoId: string | null; produto: string; lojaId: string; valor: number; moeda: Moeda; variacao: string; obs: string; foto: Blob | null; link?: string | null }

/** Grava o preço. Se já existe o mesmo produto, loja e variação, o valor antigo vai para o histórico. */
export async function salvarPreco(n: NovoPreco): Promise<Preco> {
  return db.transaction('rw', db.produtos, db.precos, db.fotos, async () => {
    const produto = await acharOuCriarProduto(n.produto, n.link ? { links: [n.link] } : {})
    const variacao = n.variacao.trim()
    const antigo = n.precoId
      ? await db.precos.get(n.precoId)
      : (await db.precos.where('produtoId').equals(produto.id).toArray()).find((p) => p.lojaId === n.lojaId && normalizar(p.variacao) === normalizar(variacao))
    let fotoId = antigo?.fotoId ?? null
    if (n.foto) {
      if (fotoId) await db.fotos.delete(fotoId)
      fotoId = novoId()
      await db.fotos.put({ id: fotoId, blob: n.foto })
    } else if (n.precoId && fotoId) {
      await db.fotos.delete(fotoId)
      fotoId = null
    }
    const mudou = antigo && (antigo.valor !== n.valor || antigo.moeda !== n.moeda)
    const p: Preco = {
      id: antigo?.id ?? novoId(), produtoId: produto.id, lojaId: n.lojaId, valor: n.valor, moeda: n.moeda, variacao, obs: n.obs.trim() || (n.precoId ? '' : (antigo?.obs ?? '')),
      fotoId, em: Date.now(), historico: antigo ? (mudou ? [{ valor: antigo.valor, moeda: antigo.moeda, em: antigo.em }, ...antigo.historico] : antigo.historico) : [],
    }
    await db.precos.put(p)
    return p
  })
}

export async function lerKv<T>(chave: string, padrao: T): Promise<T> {
  return ((await db.kv.get(chave))?.valor as T | undefined) ?? padrao
}
export const gravarKv = (chave: string, valor: unknown) => db.kv.put({ chave, valor })
