export interface Ponto { lat: number; lon: number }

export const CENTRO_CDE: Ponto = { lat: -25.5101, lon: -54.6093 }
/** Recorte do mapa que vai dentro do app. */
export const AREA_MAPA = { oeste: -54.7, sul: -25.56, leste: -54.56, norte: -25.47 }

const rad = (g: number) => (g * Math.PI) / 180

export function distanciaM(a: Ponto, b: Ponto): number {
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h))
}

/** Rumo em graus a partir do norte. */
export function rumo(a: Ponto, b: Ponto): number {
  const dLon = rad(b.lon - a.lon)
  const y = Math.sin(dLon) * Math.cos(rad(b.lat))
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLon)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

export function nomeDirecao(graus: number): string {
  const n = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste']
  return n[Math.round(graus / 45) % 8]!
}

export function textoDistancia(m: number): string {
  if (m < 1000) return `${m < 100 ? Math.round(m) : Math.round(m / 10) * 10} m`
  return `${(m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`
}

/** Ponto dentro de polígono (anéis [lon, lat]). */
export function dentro(p: Ponto, aneis: number[][][]): boolean {
  let ok = false
  for (const anel of aneis)
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [xi, yi] = anel[i] as [number, number]
      const [xj, yj] = anel[j] as [number, number]
      if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) ok = !ok
    }
  return ok
}

/** Círculo aproximado, para desenhar a precisão do GPS. */
export function circulo(c: Ponto, raioM: number, lados = 48): number[][] {
  const pts: number[][] = []
  for (let i = 0; i <= lados; i++) {
    const a = (i / lados) * 2 * Math.PI
    pts.push([
      c.lon + ((raioM / 6371008.8) * Math.sin(a) * 180) / Math.PI / Math.cos(rad(c.lat)),
      c.lat + ((raioM / 6371008.8) * Math.cos(a) * 180) / Math.PI,
    ])
  }
  return pts
}

export const LONGE_M = 15000
