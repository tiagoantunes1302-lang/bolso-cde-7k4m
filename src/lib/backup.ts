import { db, type MinhaLoja, type Loja, type Pendente, type Preco, type Produto, type LojaGuardada } from './db.ts'
import { converter, type Taxas } from './moeda.ts'

interface Backup {
  app: 'cde-bolso'; formato: 1; em: string
  produtos: Produto[]; precos: Preco[]; minhasLojas: MinhaLoja[]; pendentes: Pendente[]
  /** Cópia das lojas citadas, para o backup abrir mesmo se a base mudar. */
  lojas: LojaGuardada[]
  ajustes: { chave: string; valor: unknown }[]
  fotos: { id: string; tipo: string; base64: string }[]
}
const AJUSTES = ['cotacao', 'cota', 'moeda', 'ordemLojas', 'ordemProdutos', 'pessoas', 'orcamento', 'taxaCartao', 'conferir', 'pacotes']

async function paraBase64(b: Blob): Promise<string> {
  const u = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}

export async function exportarBackup(): Promise<Blob> {
  const [produtos, precos, minhasLojas, pendentes, fotos] = await Promise.all([db.produtos.toArray(), db.precos.toArray(), db.minhasLojas.toArray(), db.pendentes.toArray(), db.fotos.toArray()])
  const ids = [...new Set([...precos.map((p) => p.lojaId), ...minhasLojas.map((m) => m.lojaId), ...produtos.flatMap((p) => p.lojaId ?? [])])]
  const b: Backup = {
    app: 'cde-bolso', formato: 1, em: new Date().toISOString(), produtos, precos, minhasLojas, pendentes,
    lojas: (await db.lojas.bulkGet(ids)).filter((l) => l !== undefined),
    ajustes: (await db.kv.bulkGet(AJUSTES)).filter((k) => k !== undefined),
    fotos: await Promise.all(fotos.map(async (f) => ({ id: f.id, tipo: f.blob.type, base64: await paraBase64(f.blob) }))),
  }
  return new Blob([JSON.stringify(b)], { type: 'application/json' })
}

/** Devolve o que o arquivo guarda. O que já existe no celular e não está no arquivo fica como está. */
export async function importarBackup(txt: string): Promise<{ produtos: number; precos: number; fotos: number }> {
  let b: Backup
  try { b = JSON.parse(txt) } catch { throw new Error('Este arquivo não é um backup do app.') }
  if (b?.app !== 'cde-bolso' || b.formato !== 1 || ![b.produtos, b.precos, b.minhasLojas, b.fotos, b.lojas].every(Array.isArray)) throw new Error('Este arquivo não é um backup do app.')
  const fotos = b.fotos.map((f) => ({ id: f.id, blob: new Blob([Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0))], { type: f.tipo }) }))
  await db.transaction('rw', [db.produtos, db.precos, db.minhasLojas, db.pendentes, db.fotos, db.kv, db.lojas], async () => {
    await db.produtos.bulkPut(b.produtos)
    await db.precos.bulkPut(b.precos)
    await db.minhasLojas.bulkPut(b.minhasLojas)
    await db.pendentes.bulkPut(b.pendentes ?? [])
    await db.fotos.bulkPut(fotos)
    await db.kv.bulkPut((b.ajustes ?? []).filter((a) => AJUSTES.includes(a.chave)))
    const tem = new Set(await db.lojas.toCollection().primaryKeys())
    await db.lojas.bulkPut(b.lojas.filter((l) => !tem.has(l.id)).map((l) => ({ ...l, foraDaBase: true })))
  })
  return { produtos: b.produtos.length, precos: b.precos.length, fotos: fotos.length }
}

export function gerarCsv(produtos: Produto[], precos: Preco[], lojas: Map<string, Loja>, t: Taxas): string {
  const campo = (v: unknown) => {
    let s = String(v ?? '')
    if (/^[=+\-@\t]/.test(s)) s = `'${s}`
    return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  const num = (n: number) => n.toFixed(2).replace('.', ',')
  const por = new Map(produtos.map((p) => [p.id, p]))
  const linhas = [['Produto', 'Variação', 'Loja', 'Preço', 'Moeda', 'Em US$', 'Em R$', 'Data', 'Observação', 'Na lista', 'Quantidade', 'Comprado', 'Link']]
  const reg = (p: Produto, x?: Preco) => linhas.push([
    p.nome, x?.variacao ?? '', x ? (lojas.get(x.lojaId)?.nome ?? 'loja não identificada') : '', x ? num(x.valor) : '', x?.moeda ?? '',
    x ? num(converter(x.valor, x.moeda, 'USD', t)) : '', x ? num(converter(x.valor, x.moeda, 'BRL', t)) : '', x ? new Date(x.em).toLocaleString('pt-BR') : '',
    x?.obs ?? '', p.naLista ? 'sim' : 'não', String(p.qtd), p.comprado ? 'sim' : 'não', p.links[0] ?? '',
  ])
  for (const x of precos) { const p = por.get(x.produtoId); if (p) reg(p, x) }
  for (const p of produtos) if (!precos.some((x) => x.produtoId === p.id)) reg(p)
  return '\ufeff' + linhas.map((l) => l.map(campo).join(';')).join('\r\n')
}

/** Entrega o arquivo. No iPhone instalado, a folha de compartilhar é o caminho que funciona. */
export async function entregarArquivo(b: Blob, nome: string): Promise<boolean> {
  const f = new File([b], nome, { type: b.type })
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true } catch (e) { if ((e as Error).name === 'AbortError') return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(b)
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
  return true
}
