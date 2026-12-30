import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { db, juntarLojas, type Kv, type Loja, type Preco, type Produto } from './lib/db.ts'
import { CENTRO_CDE, distanciaM, LONGE_M, type Ponto } from './lib/geo.ts'
import { converter, type Moeda, type Taxas } from './lib/moeda.ts'

/* ---------- endereço da tela (depois do #) ---------- */
let passos = 0
const assinar = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export interface Rota { nome: string; id: string; p: URLSearchParams }
export function useRota(): Rota {
  const h = useSyncExternalStore(assinar, () => location.hash)
  return useMemo(() => {
    const [cam = '', q = ''] = h.replace(/^#\/?/, '').split('?')
    const i = cam.indexOf('/')
    return { nome: (i < 0 ? cam : cam.slice(0, i)) || 'mapa', id: i < 0 ? '' : decodeURIComponent(cam.slice(i + 1)), p: new URLSearchParams(q) }
  }, [h])
}
export function ir(cam: string, trocar = false) {
  if (trocar) { history.replaceState(null, '', `#/${cam}`); dispatchEvent(new HashChangeEvent('hashchange')) }
  else if (location.hash !== `#/${cam}`) { passos++; location.hash = `/${cam}` }
}
export function voltar(senao = '') {
  if (passos > 0) { passos--; history.back() } else ir(senao, true)
}
export const irLoja = (id: string) => ir(`loja/${encodeURIComponent(id)}`)

/* ---------- posição ---------- */
export type SituacaoGps = 'parado' | 'procurando' | 'demorando' | 'ok' | 'negado' | 'falhou'
export interface Posicao extends Ponto { precisao: number; em: number }
interface Gps { situacao: SituacaoGps; pos: Posicao | null; rumo: number | null; longe: boolean; ligar: () => void }

function useGps(): Gps {
  const [situacao, setSituacao] = useState<SituacaoGps>('parado')
  const [pos, setPos] = useState<Posicao | null>(null)
  const [rumo, setRumo] = useState<number | null>(null)
  const vigia = useRef<number | null>(null)
  const bussola = useRef(false)

  const ligarBussola = useCallback(async () => {
    if (bussola.current || !('DeviceOrientationEvent' in window)) return
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    try { if (D.requestPermission && (await D.requestPermission()) !== 'granted') return } catch { return }
    if (bussola.current) return
    bussola.current = true
    let ultimo = 0
    const ouvir = (e: DeviceOrientationEvent) => {
      const g = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : null)
      if (g === null || Date.now() - ultimo < 120) return
      ultimo = Date.now()
      setRumo(Math.round((g + (screen.orientation?.angle ?? 0)) % 360))
    }
    addEventListener('deviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', ouvir as EventListener)
  }, [])

  const ligar = useCallback(() => {
    void ligarBussola()
    if (!('geolocation' in navigator)) return setSituacao('falhou')
    if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current)
    setSituacao((s) => (s === 'ok' ? s : 'procurando'))
    vigia.current = navigator.geolocation.watchPosition(
      (p) => { setPos({ lat: p.coords.latitude, lon: p.coords.longitude, precisao: p.coords.accuracy, em: p.timestamp }); setSituacao('ok') },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) { setSituacao('negado'); setPos(null) }
        else setSituacao((s) => (s === 'ok' ? s : e.code === e.TIMEOUT ? 'demorando' : 'falhou'))
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
  }, [ligarBussola])

  useEffect(() => {
    if (situacao !== 'procurando') return
    const t = setTimeout(() => setSituacao((s) => (s === 'procurando' ? 'demorando' : s)), 12000)
    return () => clearTimeout(t)
  }, [situacao])
  useEffect(() => () => { if (vigia.current !== null) navigator.geolocation.clearWatch(vigia.current) }, [])
  const longe = pos !== null && distanciaM(pos, CENTRO_CDE) > LONGE_M
  return useMemo(() => ({ situacao, pos, rumo, longe, ligar }), [situacao, pos, rumo, longe, ligar])
}

/* ---------- dados ---------- */
export interface Cotacao extends Taxas { data: string; minha: boolean; fonte: string }
interface Aviso { texto: string; desfazer?: () => Promise<unknown>; n: number }
interface Dados {
  lojas: Loja[]; porId: Map<string, Loja>; produtos: Produto[]; precos: Preco[]
  precosDaLoja: Map<string, Preco[]>; precosDoProduto: Map<string, Preco[]>
  kv: Map<string, unknown>; cotacao: Cotacao
  emUsd: (p: { valor: number; moeda: Moeda }) => number
  gps: Gps; dist: (l: Ponto | { lat: number | null; lon: number | null }) => number | null
  /** De onde se mede a ordem: eu, ou o centro do mapa se não der para saber onde estou. */
  referencia: Ponto; porPerto: boolean; setCentro: (p: Ponto) => void
  aviso: Aviso | null; avisar: (texto: string, desfazer?: () => Promise<unknown>) => void; fecharAviso: () => void
}
const Ctx = createContext<Dados | null>(null)
export const useDados = () => useContext(Ctx)!

const agrupar = (ps: Preco[], k: 'lojaId' | 'produtoId') => {
  const m = new Map<string, Preco[]>()
  for (const p of ps) { const v = m.get(p[k]); if (v) v.push(p); else m.set(p[k], [p]) }
  return m
}

export function Provedor({ children, espera }: { children: ReactNode; espera: ReactNode }) {
  const base = useLiveQuery(() => db.lojas.toArray(), [])
  const minhas = useLiveQuery(() => db.minhasLojas.toArray(), [])
  const produtos = useLiveQuery(() => db.produtos.toArray(), [])
  const precos = useLiveQuery(() => db.precos.toArray(), [])
  const kvs = useLiveQuery(() => db.kv.where('chave').notEqual('rascunho').toArray(), [])
  const gps = useGps()
  const [centro, setCentro] = useState<Ponto>(CENTRO_CDE)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const avisar = useCallback((texto: string, desfazer?: () => Promise<unknown>) => setAviso({ texto, desfazer, n: Date.now() }), [])
  const fecharAviso = useCallback(() => setAviso(null), [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), aviso.desfazer ? 9000 : 6000)
    return () => clearTimeout(t)
  }, [aviso])

  const lojas = useMemo(() => (base && minhas ? juntarLojas(base, minhas) : null), [base, minhas])
  const fixos = useMemo(() => {
    if (!lojas || !produtos || !precos || !kvs) return null
    const kv = new Map((kvs as Kv[]).map((k) => [k.chave, k.valor]))
    const b = kv.get('cotacaoBase') as { brl: number; pyg: number; data: string; fonteBrl: string } | undefined
    const m = kv.get('cotacao') as { brl: number; pyg: number; data: string } | undefined
    const cotacao: Cotacao = m ? { ...m, minha: true, fonte: 'digitada por você' } : { brl: b?.brl ?? 1, pyg: b?.pyg ?? 1, data: b?.data ?? '', minha: false, fonte: b?.fonteBrl ?? '' }
    return {
      lojas, porId: new Map(lojas.map((l) => [l.id, l])), produtos, precos, kv, cotacao,
      precosDaLoja: agrupar(precos, 'lojaId'), precosDoProduto: agrupar(precos, 'produtoId'),
      emUsd: (p: { valor: number; moeda: Moeda }) => converter(p.valor, p.moeda, 'USD', cotacao),
    }
  }, [lojas, produtos, precos, kvs])

  const porPerto = gps.pos !== null && !gps.longe
  const valor = useMemo<Dados | null>(() => fixos && {
    ...fixos, gps, porPerto, referencia: porPerto ? gps.pos! : centro, setCentro, aviso, avisar, fecharAviso,
    dist: (l) => (gps.pos && l.lat !== null && l.lon !== null ? distanciaM(gps.pos, { lat: l.lat, lon: l.lon }) : null),
  }, [fixos, gps, porPerto, centro, aviso, avisar, fecharAviso])
  if (!valor) return <>{espera}</>
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useMidia(q: string): boolean {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) },
    () => matchMedia(q).matches,
  )
}
export function useOnline(): boolean {
  return useSyncExternalStore(
    (f) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } },
    () => navigator.onLine,
  )
}
export function porDistancia(lojas: Loja[], ref: Ponto): Loja[] {
  const d = new Map(lojas.map((l) => [l.id, l.lat === null || l.lon === null ? Infinity : distanciaM(ref, { lat: l.lat, lon: l.lon })]))
  return lojas.toSorted((a, b) => d.get(a.id)! - d.get(b.id)! || a.nome.localeCompare(b.nome))
}
