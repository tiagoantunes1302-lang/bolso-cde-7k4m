import 'maplibre-gl/dist/maplibre-gl.css'
import { addProtocol, Map as MapLibre, setWorkerUrl, type GeoJSONSource, type MapGeoJSONFeature } from 'maplibre-gl'
import trabalhador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { PMTiles, Protocol } from 'pmtiles'
import { useEffect, useRef, useState } from 'react'
import { ir, irLoja, useDados, useMidia } from '../estado.tsx'
import { db, type Loja, type Preco } from '../lib/db.ts'
import { AREA_MAPA, CENTRO_CDE, circulo, distanciaM, type Ponto } from '../lib/geo.ts'
import { juntar } from '../lib/juntar.ts'
import { PAREI } from '../lib/viagem.ts'
import { formatar } from '../lib/moeda.ts'
import { FonteLocal } from '../lib/offline.ts'
import { estilo, VAZIO } from './estilo.ts'
import { pinoComFoto, porImagens } from './pinos.ts'
import { fotoPronta } from '../ui/retratos.ts'

setWorkerUrl(trabalhador)
const protocolo = new Protocol()
addProtocol('pmtiles', protocolo.tile)

export interface Comandos { centralizar: () => void; mostrar: (p: Ponto, zoom?: number) => void; enquadrar: (lojas: Ponto[]) => void; centro: () => Ponto }
interface Props {
  lojas: Loja[]; escolhida: string | null; destino: Loja | null; seguindo: boolean; aoSoltar: () => void
  marcando: boolean; folga: number; achados: Map<string, string[]>; comandos: React.RefObject<Comandos | null>
}

const pontos = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features })

export default function Mapa(p: Props) {
  const { gps, setCentro, produtos, precosDaLoja, emUsd } = useDados()
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibre | null>(null)
  const [pronto, setPronto] = useState(0)
  const [fotos, setFotos] = useState(0)
  const [zoom, setZoom] = useState(15.25) // de quarto em quarto, sempre para baixo: assim nunca falta espaço
  const [erro, setErro] = useState(false)
  const escuro = useMidia('(prefers-color-scheme: dark)')
  const parado = useMidia('(prefers-reduced-motion: reduce)')
  const atual = useRef(p)
  atual.current = p
  const pos = gps.pos

  useEffect(() => {
    let vivo = true
    let m: MapLibre | null = null
    void db.arquivos.get('mapa').then((arq) => {
      if (!vivo || !caixa.current) return
      if (!arq) return setErro(true)
      protocolo.add(new PMTiles(new FonteLocal(arq.blob)))
      m = new MapLibre({
        container: caixa.current, style: estilo(escuro), center: [CENTRO_CDE.lon, CENTRO_CDE.lat], zoom: 15.4, minZoom: 11.5, maxZoom: 19.5,
        maxBounds: [[AREA_MAPA.oeste - 0.05, AREA_MAPA.sul - 0.05], [AREA_MAPA.leste + 0.05, AREA_MAPA.norte + 0.05]],
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      })
      m.touchZoomRotate.disableRotation()
      mapa.current = m
      m.setMissingStyleImageResolver(() => porImagens(m!, matchMedia('(prefers-color-scheme: dark)').matches))
      m.on('style.load', () => { porImagens(m!, matchMedia('(prefers-color-scheme: dark)').matches); setPronto((n) => n + 1) })
      m.on('zoom', () => setZoom(Math.floor(m!.getZoom() * 4) / 4))
      m.on('dragstart', () => atual.current.aoSoltar())
      m.on('moveend', () => { const c = m!.getCenter(); setCentro({ lat: c.lat, lon: c.lng }) })
      m.on('click', async (e) => {
        if (atual.current.marcando) return
        const r = 14
        const f = m!.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['precos', 'minhas', 'marcos', 'lojas', 'grupos'] })
        const grupo = f.find((x) => x.layer.id === 'grupos')
        const soltas = [...new Set(f.filter((x) => x.layer.id !== 'grupos').flatMap((x) => (x.properties.id as string).split('|')))]
        // os meus cartões não se cobrem: o toque em cima de um é sempre dele. Com várias lojas, abre a lista
        const meu = m!.queryRenderedFeatures(e.point, { layers: ['precos', 'minhas'] })[0]
        if (meu) { const id = meu.properties.id as string; return id.includes('|') ? ir(`ponto/${encodeURIComponent(id)}`) : irLoja(id) }
        if (grupo && !soltas.length) return abrirGrupo(m!, grupo)
        if (!soltas.length) return
        if (soltas.length === 1) return irLoja(soltas[0]!)
        // mais de uma sob o dedo: se for um toque certeiro numa só, abre; senão, mostra a lista
        const alvo = m!.queryRenderedFeatures(e.point, { layers: ['precos', 'minhas', 'marcos', 'lojas'] })
        const exatas = [...new Set(alvo.flatMap((x) => (x.properties.id as string).split('|')))]
        if (exatas.length === 1 && m!.getZoom() < 18.5) return irLoja(exatas[0]!)
        ir(`ponto/${encodeURIComponent(soltas.join('|'))}`)
      })
    })
    return () => { vivo = false; m?.remove(); mapa.current = null }
    // o mapa nasce uma vez só
  }, [])

  async function abrirGrupo(m: MapLibre, g: MapGeoJSONFeature) {
    const folhas = await (m.getSource('lojas') as GeoJSONSource).getClusterLeaves(g.properties.cluster_id, 500, 0)
    const xy = folhas.map((f) => (f.geometry as GeoJSON.Point).coordinates as [number, number])
    const o = Math.min(...xy.map((c) => c[0])), l = Math.max(...xy.map((c) => c[0])), s = Math.min(...xy.map((c) => c[1])), n = Math.max(...xy.map((c) => c[1]))
    if (distanciaM({ lat: s, lon: o }, { lat: n, lon: l }) < 25) return ir(`ponto/${encodeURIComponent(folhas.map((f) => f.properties!.id).join('|'))}`)
    enquadrar([{ lat: s, lon: o }, { lat: n, lon: l }], 18.4)
    atual.current.aoSoltar()
  }

  const primeira = useRef(true)
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return }
    mapa.current?.setStyle(estilo(escuro), { diff: false })
  }, [escuro])

  useEffect(() => {
    const m = mapa.current
    if (!m || !pronto) return
    const comuns: GeoJSON.Feature[] = []
    const marcos: GeoJSON.Feature[] = [] // shoppings e galerias não entram em grupo: servem de referência
    const minhas: GeoJSON.Feature[] = []
    const meus: { l: Loja; lat: number; lon: number; escolhida: boolean; ps: Preco[] }[] = []
    const porProduto = new Map(produtos.map((x) => [x.id, x]))
    for (const l of p.lojas) {
      if (l.lat === null || l.lon === null || (p.marcando && l.id === p.escolhida)) continue
      const ps = precosDaLoja.get(l.id) ?? []
      const escolhida = l.id === p.escolhida
      const f = (props: object): GeoJSON.Feature => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [l.lon!, l.lat!] }, properties: { id: l.id, nome: l.nome, cat: l.categoria, ...props } })
      if (!ps.length && !l.queroPassar && !escolhida) { (l.categoria === 'shopping' || l.id === PAREI ? marcos : comuns).push(f({})); continue }
      const buscados = p.achados.get(l.id) // na busca e no “Mais barato”, valem só os produtos achados
      meus.push({ l, lat: l.lat, lon: l.lon, escolhida, ps: buscados ? ps.filter((x) => buscados.includes(x.produtoId)) : ps })
    }
    // quem tem mais coisa segura o lugar; as que ficariam por cima entram no mesmo cartão
    meus.sort((a, b) => Number(b.escolhida) - Number(a.escolhida) || b.ps.length - a.ps.length || a.l.id.localeCompare(b.l.id))
    for (const g of juntar(meus, zoom)) {
      const { l, lat, lon, escolhida } = g[0]!
      const varias = escolhida ? 1 : g.length
      const menor = (escolhida ? g[0]!.ps : g.flatMap((x) => x.ps)).toSorted((a, b) => emUsd(a) - emUsd(b))[0]
      const estado = escolhida ? 'escolhida' : g.some((x) => x.l.queroPassar) ? 'passar' : 'normal'
      // a foto é a do produto que está na etiqueta de preço
      const produto = menor && porProduto.get(menor.produtoId)
      const url = produto && fotoPronta(produto)
      const minha = menor?.fotoId
      const chegou = () => setFotos((n) => n + 1)
      const comFoto = url ? pinoComFoto(m, url, l.categoria, estado, varias, () => fetch(url).then((x) => x.blob()), chegou)
        : minha ? pinoComFoto(m, minha, l.categoria, estado, varias, () => db.fotos.get(minha).then((x) => x?.blob), chegou) : undefined
      minhas.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: {
        id: escolhida ? l.id : g.map((x) => x.l.id).join('|'), nome: varias === 1 ? l.nome : comFoto ? '' : `${varias} lojas`, cat: l.categoria,
        pino: comFoto ?? `pino-${l.categoria}-${estado}`, altura: comFoto ? (varias > 1 ? 'grupo' : 'foto') : estado, peso: escolhida ? 3 : menor ? 2 : 1,
        preco: menor ? formatar(menor.valor, menor.moeda) : '',
      } })
    }
    ;(m.getSource('lojas') as GeoJSONSource | undefined)?.setData(pontos(comuns))
    ;(m.getSource('marcos') as GeoJSONSource | undefined)?.setData(pontos(marcos))
    ;(m.getSource('minhas') as GeoJSONSource | undefined)?.setData(pontos(minhas))
  }, [pronto, fotos, zoom, p.lojas, p.escolhida, p.marcando, p.achados, produtos, precosDaLoja, emUsd])

  useEffect(() => {
    const m = mapa.current
    if (!m || !pronto) return
    const por = (id: string, d: GeoJSON.GeoJSON) => (m.getSource(id) as GeoJSONSource | undefined)?.setData(d)
    if (!pos) { por('eu', VAZIO); por('precisao', VAZIO); por('rota', VAZIO); return }
    por('eu', { type: 'Feature', geometry: { type: 'Point', coordinates: [pos.lon, pos.lat] }, properties: { rumo: gps.rumo ?? 0, temRumo: gps.rumo !== null } })
    por('precisao', pos.precisao > 8 ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [circulo(pos, Math.min(pos.precisao, 5000))] }, properties: {} } : VAZIO)
    const d = p.destino
    por('rota', d && d.lat !== null && d.lon !== null ? { type: 'Feature', geometry: { type: 'LineString', coordinates: [[pos.lon, pos.lat], [d.lon, d.lat]] }, properties: {} } : VAZIO)
  }, [pronto, pos, gps.rumo, p.destino])

  const mover = (c: Ponto, zoom?: number) => mapa.current?.easeTo({
    center: [c.lon, c.lat], zoom: zoom ?? mapa.current.getZoom(), padding: atual.current.marcando ? { top: 0, bottom: 0, left: 0, right: 0 } : { top: atual.current.escolhida ? 90 : 170, bottom: atual.current.folga, left: 0, right: 0 }, duration: parado ? 0 : 450,
  })
  /** Põe os pontos na parte livre do mapa. O fitBounds soma a margem dele à que já existe e desiste quando não cabe. */
  function enquadrar(ls: Ponto[], maximo: number) {
    const m = mapa.current
    if (!m || !ls.length) return
    const { clientWidth: w, clientHeight: h } = m.getContainer()
    const topo = 190
    const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)
    const xs = ls.map((l) => l.lon), ys = ls.map((l) => l.lat)
    const [o, l, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const cabe = Math.min((w - 110) / ((l - o) / 360 || 1e-9), Math.max(40, h - topo - atual.current.folga - 90) / (y(n) - y(s) || 1e-9))
    m.easeTo({ center: [(o + l) / 2, (s + n) / 2], zoom: Math.min(maximo, Math.log2(cabe / 512)), padding: { top: topo + 45, bottom: atual.current.folga, left: 0, right: 0 }, duration: parado ? 0 : 450 })
  }
  p.comandos.current = {
    centralizar: () => { if (pos) mover(pos, Math.max(mapa.current?.getZoom() ?? 0, 16.5)) },
    mostrar: mover,
    enquadrar: (ls) => enquadrar(ls, 17),
    centro: () => { const m = mapa.current; const r = m?.getContainer(); const c = m && r ? m.unproject([r.clientWidth / 2, r.clientHeight / 2]) : null; return c ? { lat: c.lat, lon: c.lng } : CENTRO_CDE },
  }

  useEffect(() => { if (pronto && p.seguindo && pos && !gps.longe) mover(pos) }, [pronto, p.seguindo, pos])

  // ao escolher uma loja (ou voltar a ela), leva o mapa até o ponto
  useEffect(() => {
    const l = p.lojas.find((x) => x.id === p.escolhida)
    if (!pronto || !l || l.lat === null || l.lon === null) return
    if (p.destino && pos && !gps.longe) {
      enquadrar([{ lat: pos.lat, lon: pos.lon }, { lat: l.lat, lon: l.lon }], 18)
      return
    }
    mover({ lat: l.lat, lon: l.lon }, Math.max(mapa.current?.getZoom() ?? 0, 16.6))
  }, [pronto, p.escolhida, p.destino?.id, p.marcando])

  if (erro) return <div className="mapa-falta"><p>O mapa ainda não foi baixado.</p><button className="botao" onClick={() => ir('ajustes')}>Baixar o mapa</button></div>
  return <div ref={caixa} className="mapa" data-pronto={pronto > 0} aria-label="Mapa das lojas" />
}
