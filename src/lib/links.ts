export type Pedido =
  | { tipo: 'comparacao' | 'oferta'; url: string; nome: string; codigo: string }
  | { tipo: 'loja'; url: string; nome: string; slug: string }
  | { tipo: 'outro-site'; url: string; nome: string }
  | { tipo: 'texto'; nome: string }

const GRAFIA: Record<string, string> = {
  iphone: 'iPhone', ipad: 'iPad', macbook: 'MacBook', imac: 'iMac', airpods: 'AirPods', jbl: 'JBL', lg: 'LG', hp: 'HP', tv: 'TV', led: 'LED',
  oled: 'OLED', qled: 'QLED', usb: 'USB', ssd: 'SSD', hd: 'HD', ram: 'RAM', gps: 'GPS', '5g': '5G', '4g': '4G', '4k': '4K', '8k': '8K',
  playstation: 'PlayStation', gopro: 'GoPro', dji: 'DJI', edp: 'EDP', edt: 'EDT', ps5: 'PS5', ps4: 'PS4', esim: 'eSIM', pro: 'Pro', nvme: 'NVMe',
  de: 'de', da: 'da', do: 'do', para: 'para', com: 'com', e: 'e', em: 'em',
}

/** "celular-apple-iphone-17-256gb" vira "Celular Apple iPhone 17 256GB". Só usa o que está no link. */
export function nomeDoSlug(slug: string): string {
  let s = slug
  try { s = decodeURIComponent(slug) } catch { /* link com % solto: usa como está */ }
  const nome = s
    .replace(/\.(html?|php|aspx?)$/i, '')
    .split(/[-_+\s]+/)
    .filter(Boolean)
    .map((p) => {
      const b = p.toLowerCase()
      if (Object.hasOwn(GRAFIA, b)) return GRAFIA[b]!
      if (/^\d+(gb|tb|mb|w|mah|hz|v)$/.test(b)) return b.replace(/(gb|tb|mb|w|v)$/, (u) => u.toUpperCase()).replace('mah', 'mAh').replace('hz', 'Hz')
      if (/^\d+ml$/.test(b)) return b
      if (/\d/.test(b) && /[a-z]/.test(b)) return b.toUpperCase()
      return b.charAt(0).toUpperCase() + b.slice(1)
    })
    .join(' ')
  return nome.charAt(0).toUpperCase() === 'I' && /^i(Phone|Pad|Mac)/.test(nome) ? nome : nome.charAt(0).toUpperCase() + nome.slice(1)
}

/** Reconhece uma linha: link do Compras Paraguai, link de outro site ou texto comum. */
export function reconhecer(linha: string): Pedido | null {
  const t = linha.trim()
  if (!t) return null
  const achado = /(?:https?:\/\/|www\.|(?:m\.)?comprasparaguai\.com\.br\/)[^\s<>"']+/i.exec(t)?.[0].replace(/[),.;!]+$/, '')
  if (!achado) return { tipo: 'texto', nome: t.replace(/\s+/g, ' ') }
  let u: URL
  try { u = new URL(/^https?:/i.test(achado) ? achado : `https://${achado}`) } catch { return { tipo: 'texto', nome: t } }
  const partes = u.pathname.split('/').filter(Boolean)
  if (/^(www\.|m\.)?comprasparaguai\.com\.br$/i.test(u.hostname)) {
    const url = `https://www.comprasparaguai.com.br${u.pathname}`
    if (partes[0] === 'lojas' && partes[1]) return { tipo: 'loja', url, slug: partes[1].toLowerCase(), nome: nomeDoSlug(partes[1]) }
    if (partes.length === 1) {
      const m = /^(.+?)(__?)(\d+)$/.exec(partes[0]!)
      if (m) return { tipo: m[2] === '__' ? 'oferta' : 'comparacao', url, nome: nomeDoSlug(m[1]!), codigo: m[3]! }
    }
    const q = u.searchParams.get('q')
    if (q) return { tipo: 'outro-site', url: u.href, nome: q.replace(/\s+/g, ' ').trim() }
  }
  // em outros sites, o nome costuma ser o trecho mais comprido com letras
  const trecho = partes.filter((p) => /[a-z]{3}/i.test(p) && /[-_+]/.test(p)).toSorted((a, b) => b.length - a.length)[0]
  const antes = t.slice(0, t.indexOf(achado.slice(0, 12))).replace(/[:\-–\s]+$/, '').trim()
  return { tipo: 'outro-site', url: u.href, nome: trecho ? nomeDoSlug(trecho.replace(/[-_](?:p|id|mlb)?-?\d{5,}$/i, '')) : antes.slice(0, 80) }
}

export const linhasDe = (txt: string) => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
