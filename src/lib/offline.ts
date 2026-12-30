import type { RangeResponse, Source } from 'pmtiles'
import { atualizarBase, db, lerKv } from './db.ts'

export const RAIZ = import.meta.env.BASE_URL

/** Lê o mapa de dentro do IndexedDB: sem rede e sem requisição parcial. */
export class FonteLocal implements Source {
  private blob: Blob
  constructor(blob: Blob) { this.blob = blob }
  getKey() { return 'cde' }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    return { data: await this.blob.slice(offset, offset + length).arrayBuffer() }
  }
}

export async function baixarMapa(progresso: (feito: number, total: number) => void): Promise<void> {
  const r = await fetch(`${RAIZ}dados/mapa.pmtiles?v=${__MAPA__.versao}`, { cache: 'no-store' })
  if (!r.ok || !r.body) throw new Error('O mapa não baixou. Confira a internet e tente de novo.')
  const partes: BlobPart[] = []
  let feito = 0
  const leitor = r.body.getReader()
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    partes.push(value)
    feito += value.byteLength
    progresso(Math.min(feito, __MAPA__.bytes), __MAPA__.bytes)
  }
  if (feito !== __MAPA__.bytes) throw new Error('O mapa veio incompleto. Tente de novo.')
  await db.arquivos.put({ id: 'mapa', blob: new Blob(partes), versao: __MAPA__.versao })
}

/** Só busca o arquivo quando a versão do app traz lojas novas. Sem rede, ele vem do cache do próprio app. */
export async function garantirLojas(): Promise<void> {
  if ((await lerKv('versaoLojas', '')) === __LOJAS__ && (await db.lojas.count()) > 0) return
  const r = await fetch(`${RAIZ}dados/lojas.json`)
  if (!r.ok) throw new Error('A lista de lojas não baixou. Confira a internet e tente de novo.')
  await atualizarBase(await r.json())
}

/** Espera o app inteiro ficar guardado pelo service worker. */
export async function garantirApp(): Promise<void> {
  if (!('serviceWorker' in navigator)) throw new Error('Este navegador não guarda apps para usar sem internet. Use o Chrome ou o Safari.')
  const limite = new Promise<never>((_, erro) => setTimeout(() => erro(new Error('O app demorou para ser guardado. Tente de novo.')), 90_000))
  await Promise.race([navigator.serviceWorker.ready, limite])
}

export interface EstadoOffline { app: boolean; lojas: number; mapa: 'pronto' | 'velho' | 'falta' }
export async function estadoOffline(): Promise<EstadoOffline> {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration(RAIZ) : undefined
  const mapa = await db.arquivos.get('mapa')
  return { app: Boolean(reg?.active), lojas: await db.lojas.count(), mapa: !mapa ? 'falta' : mapa.versao === __MAPA__.versao ? 'pronto' : 'velho' }
}
