import type { Map as Mapa } from 'maplibre-gl'
import { CATEGORIAS, type Categoria } from '../lib/categorias.ts'
import { COR } from '../ui/cores.ts'
import { ICONE_CATEGORIA } from '../ui/Icone.tsx'

const R = 3 // pixels por ponto: nítido em qualquer celular
type No = [string, Record<string, string | number | undefined>]

function caminho([t, a]: No): Path2D {
  const n = (k: string) => Number(a[k] ?? 0)
  const p = new Path2D()
  if (t === 'path') return new Path2D(String(a.d))
  if (t === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, 7)
  else if (t === 'ellipse') p.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), 0, 0, 7)
  else if (t === 'rect') p.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx'))
  else if (t === 'line') { p.moveTo(n('x1'), n('y1')); p.lineTo(n('x2'), n('y2')) }
  else if (t === 'polyline' || t === 'polygon') {
    const v = String(a.points).trim().split(/[\s,]+/).map(Number)
    for (let i = 0; i < v.length; i += 2) p[i ? 'lineTo' : 'moveTo'](v[i]!, v[i + 1]!)
    if (t === 'polygon') p.closePath()
  }
  return p
}

function tela(l: number, a: number) {
  const c = document.createElement('canvas')
  c.width = l * R
  c.height = a * R
  const g = c.getContext('2d')!
  g.scale(R, R)
  return g
}
const dados = (g: CanvasRenderingContext2D) => g.getImageData(0, 0, g.canvas.width, g.canvas.height)

/** Fachadinha com toldo listrado na cor da categoria; a ponta marca o lugar. */
function pino(cat: Categoria, estado: string, escuro: boolean): ImageData {
  const l = estado === 'normal' ? 34 : estado === 'escolhida' ? 50 : 40
  const g = tela(l + 8, l + 14)
  const cor = COR[cat]
  const m = l / 2 + 4
  const base = l + 4
  const passar = estado === 'passar'
  const corpo = passar ? '#0B57E3' : escuro ? '#F4F7FF' : '#fff'
  const p = new Path2D()
  p.moveTo(4, 8); p.lineTo(l + 4, 8); p.lineTo(l + 4, base - 6); p.arcTo(l + 4, base, l - 2, base, 6)
  p.lineTo(m + 6, base); p.lineTo(m, base + 8); p.lineTo(m - 6, base); p.lineTo(10, base); p.arcTo(4, base, 4, base - 6, 6); p.closePath()
  g.save()
  g.shadowColor = 'rgba(16,32,74,.38)'; g.shadowBlur = 4 * R; g.shadowOffsetY = 1.5 * R
  g.fillStyle = corpo; g.fill(p)
  g.restore()
  g.lineJoin = 'round'
  if (estado === 'escolhida') { g.strokeStyle = '#10204A'; g.lineWidth = 3; g.stroke(p); g.fillStyle = corpo; g.fill(p) }
  // toldo: cinco faixas com a barra em ondas
  const larg = l + 4
  const faixa = larg / 5
  const alto = l * 0.24
  for (let k = 0; k < 5; k++) {
    g.fillStyle = k % 2 ? '#fff' : cor
    g.beginPath()
    if (k === 0 || k === 4) g.roundRect(2 + k * faixa, 3, faixa, alto + 1, k ? [0, 4, 0, 0] : [4, 0, 0, 0])
    else g.rect(2 + k * faixa, 3, faixa, alto + 1)
    g.fill()
    g.beginPath(); g.arc(2 + (k + 0.5) * faixa, 3 + alto, faixa / 2, 0, Math.PI); g.fill()
  }
  g.strokeStyle = cor; g.lineWidth = 1; g.beginPath(); g.moveTo(5, 3.5); g.lineTo(l + 3, 3.5); g.stroke()
  const topo = 3 + alto + faixa / 2
  const e = ((base - topo) * 0.88) / 24
  g.translate(m - 12 * e, (topo + base) / 2 - 12 * e)
  g.scale(e, e)
  g.strokeStyle = passar ? '#fff' : cor
  g.lineWidth = 2.4
  g.lineCap = 'round'
  for (const no of ICONE_CATEGORIA[cat] as No[]) g.stroke(caminho(no))
  return dados(g)
}

/** Cartão com a foto do produto. Com várias lojas no mesmo lugar, uma faixa diz quantas são. */
function pinoFoto(foto: ImageBitmap, cat: Categoria, estado: string, varias: number): ImageData {
  const l = varias > 1 ? 54 : 46
  const faixa = varias > 1 ? 17 : 0
  const g = tela(l + 8, l + 14 + faixa)
  const m = l / 2 + 4
  const base = l + 4 + faixa
  const p = new Path2D()
  p.moveTo(m, base + 8); p.lineTo(m - 7, base); p.arcTo(4, base, 4, 4, 9); p.arcTo(4, 4, l + 4, 4, 9); p.arcTo(l + 4, 4, l + 4, base, 9); p.arcTo(l + 4, base, m, base, 9); p.lineTo(m + 7, base); p.closePath()
  g.save()
  g.shadowColor = 'rgba(16,32,74,.45)'; g.shadowBlur = 4 * R; g.shadowOffsetY = 1.5 * R
  g.fillStyle = estado === 'escolhida' ? '#10204A' : varias > 1 || estado === 'passar' ? '#0B57E3' : COR[cat]; g.fill(p)
  g.restore()
  const b = estado === 'normal' ? 2.5 : 3.5
  const lado = l - 2 * b
  if (faixa) {
    g.fillStyle = '#fff'; g.font = '700 13px "Mapa Semibold", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(`${varias} lojas`, m, base - faixa / 2 - 0.5, l - 4)
  }
  g.beginPath(); g.roundRect(4 + b, 4 + b, lado, lado, 7); g.fillStyle = '#fff'; g.fill(); g.clip()
  // a foto inteira cabe no quadrado, mesmo a que eu tirei em pé
  const e = Math.min(lado / foto.width, lado / foto.height)
  g.imageSmoothingQuality = 'high'
  g.drawImage(foto, m - (foto.width * e) / 2, 4 + l / 2 - (foto.height * e) / 2, foto.width * e, foto.height * e)
  return dados(g)
}

const fotos = new Map<string, ImageBitmap | null>()
/** Nome da imagem do pino com foto, ou nada enquanto ela não carregou. `ler` só roda uma vez por foto. */
export function pinoComFoto(mapa: Mapa, chave: string, cat: Categoria, estado: string, varias: number, ler: () => Promise<Blob | undefined>, chegou: () => void): string | undefined {
  const f = fotos.get(chave)
  if (f) {
    const id = `foto-${chave}-${cat}-${estado}-${varias}`
    if (!mapa.hasImage(id)) mapa.addImage(id, pinoFoto(f, cat, estado, varias), { pixelRatio: R })
    return id
  }
  if (f === undefined) {
    fotos.set(chave, null)
    ler().then((b) => b && createImageBitmap(b)).then((i) => { if (i) { fotos.set(chave, i); chegou() } }, () => fotos.delete(chave))
  }
  return undefined
}

function etiqueta(): ImageData {
  const g = tela(40, 24)
  const p = new Path2D('M10 1H39V23H1V10Z')
  g.fillStyle = '#FFD21F'; g.fill(p)
  g.strokeStyle = '#10204A'; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(p)
  g.fillStyle = '#10204A'; g.beginPath(); g.arc(9.5, 12, 2, 0, 7); g.fill()
  return dados(g)
}

/** Bolinha com o número de lojas. */
function grupo(escuro: boolean): ImageData {
  const g = tela(42, 42)
  g.beginPath(); g.arc(21, 21, 19, 0, 7)
  g.fillStyle = escuro ? '#0F1A38' : '#fff'; g.fill()
  g.strokeStyle = escuro ? '#86ADFF' : '#0B57E3'; g.lineWidth = 2.5; g.stroke()
  return dados(g)
}

function eu(comRumo: boolean): ImageData {
  const g = tela(56, 56)
  if (comRumo) {
    g.fillStyle = 'rgba(11,87,227,.35)'
    g.beginPath(); g.moveTo(28, 28); g.arc(28, 28, 27, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill()
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(28, 28, 11, 0, 7); g.fill()
  g.fillStyle = '#0B57E3'; g.beginPath(); g.arc(28, 28, 8, 0, 7); g.fill()
  g.strokeStyle = 'rgba(20,33,61,.45)'; g.lineWidth = 1; g.beginPath(); g.arc(28, 28, 11.5, 0, 7); g.stroke()
  return dados(g)
}

export function porImagens(mapa: Mapa, escuro: boolean) {
  const por = (id: string, img: ImageData, extra = {}) => { if (!mapa.hasImage(id)) mapa.addImage(id, img, { pixelRatio: R, ...extra }) }
  for (const cat of Object.keys(CATEGORIAS) as Categoria[])
    for (const est of ['normal', 'passar', 'escolhida']) por(`pino-${cat}-${est}`, pino(cat, est, escuro))
  por('etiqueta', etiqueta(), { stretchX: [[14 * R, 36 * R]], stretchY: [[13 * R, 21 * R]], content: [14 * R, 3 * R, 36 * R, 21 * R] })
  por('grupo', grupo(escuro))
  por('eu', eu(false))
  por('eu-rumo', eu(true))
}
