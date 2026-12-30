import type { Map as Mapa } from 'maplibre-gl'
import { CATEGORIAS, type Categoria } from '../lib/categorias.ts'
import { ICONE_CATEGORIA, ICONES } from '../ui/Icone.tsx'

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

/** Placa quadrada com ponta: lembra a placa de fachada, e não o alfinete de sempre. */
function pino(cat: Categoria, estado: string, escuro: boolean): ImageData {
  const lado = estado === 'normal' ? 26 : estado === 'escolhida' ? 38 : 31
  const g = tela(lado + 4, lado + 10)
  const tinta = '#14213D'
  const [fundo, traco, borda] =
    estado === 'passar' ? (escuro ? ['#8FB0FF', '#0B1220', '#0B1220'] : ['#1D4ED8', '#fff', '#fff'])
    : estado === 'escolhida' ? (escuro ? ['#fff', tinta, '#0B1220'] : [tinta, '#fff', '#fff'])
    : escuro ? ['#22304B', '#DCE5F2', '#0B1220'] : ['#fff', tinta, '#5B6B86']
  const p = new Path2D()
  const m = lado / 2 + 2
  p.moveTo(6, 2); p.lineTo(lado - 2, 2); p.arcTo(lado + 2, 2, lado + 2, 6, 4); p.lineTo(lado + 2, lado - 2); p.arcTo(lado + 2, lado + 2, lado - 2, lado + 2, 4)
  p.lineTo(m + 5, lado + 2); p.lineTo(m, lado + 8); p.lineTo(m - 5, lado + 2)
  p.lineTo(6, lado + 2); p.arcTo(2, lado + 2, 2, lado - 2, 4); p.lineTo(2, 6); p.arcTo(2, 2, 6, 2, 4); p.closePath()
  g.lineJoin = 'round'
  g.lineWidth = estado === 'normal' ? 2.4 : 3
  g.strokeStyle = borda!
  g.stroke(p)
  g.fillStyle = fundo!
  g.fill(p)
  const e = (lado * 0.66) / 24
  g.translate(m - 12 * e, m - 12 * e)
  g.scale(e, e)
  g.strokeStyle = traco!
  g.lineWidth = 2.1
  g.lineCap = 'round'
  for (const no of ICONE_CATEGORIA[cat] as No[]) g.stroke(caminho(no))
  return dados(g)
}

function etiqueta(): ImageData {
  const g = tela(40, 24)
  const p = new Path2D('M10 1H39V23H1V10Z')
  g.fillStyle = '#FFD21F'; g.fill(p)
  g.strokeStyle = '#14213D'; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke(p)
  g.fillStyle = '#14213D'; g.beginPath(); g.arc(9.5, 12, 2, 0, 7); g.fill()
  return dados(g)
}

function eu(comRumo: boolean): ImageData {
  const g = tela(56, 56)
  if (comRumo) {
    g.fillStyle = 'rgba(29,78,216,.35)'
    g.beginPath(); g.moveTo(28, 28); g.arc(28, 28, 27, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill()
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(28, 28, 11, 0, 7); g.fill()
  g.fillStyle = '#1D4ED8'; g.beginPath(); g.arc(28, 28, 8, 0, 7); g.fill()
  g.strokeStyle = 'rgba(20,33,61,.45)'; g.lineWidth = 1; g.beginPath(); g.arc(28, 28, 11.5, 0, 7); g.stroke()
  return dados(g)
}

export function porImagens(mapa: Mapa, escuro: boolean) {
  const por = (id: string, img: ImageData, extra = {}) => { if (!mapa.hasImage(id)) mapa.addImage(id, img, { pixelRatio: R, ...extra }) }
  for (const cat of Object.keys(CATEGORIAS) as Categoria[])
    for (const est of ['normal', 'passar', 'escolhida']) por(`pino-${cat}-${est}`, pino(cat, est, escuro))
  por('etiqueta', etiqueta(), { stretchX: [[14 * R, 36 * R]], stretchY: [[13 * R, 21 * R]], content: [14 * R, 3 * R, 36 * R, 21 * R] })
  por('eu', eu(false))
  por('eu-rumo', eu(true))
}
export { ICONES }
