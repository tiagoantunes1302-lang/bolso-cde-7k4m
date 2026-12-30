/** Leitura das páginas do Compras Paraguai. Não usa classes CSS: se apoia em links e textos, que mudam menos. */
import { parse } from 'node-html-parser'
import { lerHorarioOsm, type Semana } from '../src/lib/horario.ts'
import { normalizar } from '../src/lib/texto.ts'

export interface LojaCp {
  slug: string; nome: string; endereco: string | null; lat: number | null; lon: number | null
  horarioTexto: string | null; semana: Semana | null; telefone: string | null; whatsapp: string | null
  site: string | null; instagram: string | null; cidade: string | null
}

export const ehBloqueio = (status: number, cfMitigado: string | null, html: string) =>
  cfMitigado !== null || [401, 403, 429, 503].includes(status) || /<title>\s*(just a moment|attention required|um momento)/i.test(html) || /challenges\.cloudflare\.com|g-recaptcha|h-captcha/i.test(html.slice(0, 20000)) && html.length < 60000

/** Intervalo pedido no robots.txt e caminhos proibidos para todos os agentes. */
export function lerRobots(txt: string): { esperaS: number; proibidos: string[] } {
  let vale = false
  let anteriorEraAgente = false
  let esperaS = 10
  const proibidos: string[] = []
  for (const linha of txt.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean)) {
    const [k, ...r] = linha.split(':')
    const v = r.join(':').trim()
    const chave = k!.trim().toLowerCase()
    if (chave === 'user-agent') {
      vale = (anteriorEraAgente && vale) || v === '*'
      anteriorEraAgente = true
      continue
    }
    anteriorEraAgente = false
    if (chave === 'crawl-delay') esperaS = Math.max(esperaS, Number(v) || 0) // o maior de todos: mais cuidadoso
    if (vale && chave === 'disallow' && v) proibidos.push(v)
  }
  return { esperaS, proibidos }
}

export function proibido(caminho: string, regras: string[]): boolean {
  return regras.some((r) => {
    const re = r.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')
    return new RegExp('^' + re).test(caminho)
  })
}

export function lerListaLojas(html: string): string[] {
  const s = new Set<string>()
  for (const a of parse(html).querySelectorAll('a[href]')) {
    const m = /^(?:https?:\/\/www\.comprasparaguai\.com\.br)?\/lojas\/([a-z0-9][a-z0-9-]*)\/?(?:[?#].*)?$/i.exec(a.getAttribute('href')!)
    if (m) s.add(m[1]!.toLowerCase())
  }
  return [...s]
}

/** Só aceita coordenadas escritas num link de mapa ou nos dados estruturados da página. */
export function lerCoordenada(html: string): { lat: number; lon: number } | null {
  const h = html.replaceAll('&amp;', '&').replaceAll('%2C', ',').replaceAll('%2c', ',')
  const m =
    /(?:google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl)[^"'<>\s]*?(?:[=@/]|loc:)(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/i.exec(h) ??
    /"latitude"\s*:\s*"?(-?\d{1,2}\.\d{3,})"?\s*,\s*"longitude"\s*:\s*"?(-?\d{1,3}\.\d{3,})/i.exec(h)
  return m ? { lat: Number(m[1]), lon: Number(m[2]) } : null
}

const CIDADES = ['Ciudad del Este', 'Salto del Guairá', 'Pedro Juan Caballero', 'Asunción', 'Encarnación', 'Hernandarias', 'Presidente Franco']

const DIAS: Record<string, string> = { domingo: 'Su', dom: 'Su', segunda: 'Mo', seg: 'Mo', terca: 'Tu', ter: 'Tu', quarta: 'We', qua: 'We', quinta: 'Th', qui: 'Th', sexta: 'Fr', sex: 'Fr', sabado: 'Sa', sab: 'Sa' }
/** "Segunda a sexta das 7h às 16h, sábado 07:00 - 15:00". Sem certeza, null. */
export function lerHorarioPt(txt: string): Semana | null {
  const t = txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('-feira', '')
  const dia = `(${Object.keys(DIAS).toSorted((a, b) => b.length - a.length).join('|')})`
  const hora = '(\\d{1,2})(?::|h)?(\\d{2})?\\s*(?:h|hs|hrs)?'
  const re = new RegExp(`${dia}s?\\.?(?:\\s*(a|ate|e|-)\\s*${dia}s?\\.?)?\\s*:?\\s*(?:(fechad[oa])|(?:das|de)?\\s*${hora}\\s*(?:as|a|ate|-|–)\\s*${hora})`, 'g')
  const regras: string[] = []
  for (const m of t.matchAll(re)) {
    const dias = m[3] ? `${DIAS[m[1]!]}${m[2] === 'e' ? ',' : '-'}${DIAS[m[3]]}` : DIAS[m[1]!]
    regras.push(m[4] ? `${dias} off` : `${dias} ${m[5]!.padStart(2, '0')}:${m[6] ?? '00'}-${m[7]!.padStart(2, '0')}:${m[8] ?? '00'}`)
  }
  return regras.length ? lerHorarioOsm(regras.join('; ')) : null
}

export function lerPaginaLoja(slug: string, html: string): LojaCp {
  const doc = parse(html)
  const nome = doc.querySelector('h1')?.text.replace(/\s+/g, ' ').trim()
  if (!nome || nome.length > 90) throw new Error('não achei o nome da loja (h1): o site pode ter mudado')
  const links = doc.querySelectorAll('a[href]').map((a) => a.getAttribute('href')!.replaceAll('&amp;', '&'))
  const achar = (r: RegExp) => links.find((l) => r.test(l)) ?? null
  const zap = /(?:wa\.me\/|phone=)\+?(\d{8,15})/.exec(achar(/wa\.me\/\+?\d|api\.whatsapp\.com\/send|whatsapp:\/\/send/) ?? '')?.[1]
  doc.querySelectorAll('script,style,noscript,footer,header,nav').forEach((x) => x.remove())
  const linhas = doc.structuredText.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  const depoisDe = (rotulo: RegExp) => {
    const i = linhas.findIndex((l) => rotulo.test(normalizar(l)))
    if (i < 0) return null
    const mesma = linhas[i]!.replace(/^[^:]{0,30}:\s*/, '')
    const v = mesma !== linhas[i] ? mesma : linhas[i + 1]
    return v && v.length <= 200 ? v : null
  }
  const endereco = depoisDe(/^endereco/)
  const iH = linhas.findIndex((l) => /^horario/.test(normalizar(l)))
  const blocoH = iH < 0 ? null : linhas.slice(iH, iH + 5).filter((l) => /\d/.test(l) || /fechad/i.test(l)).join(', ').slice(0, 200) || null
  const jsonCidade = /"addressLocality"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? null
  const cidade = jsonCidade ?? CIDADES.find((c) => normalizar(endereco ?? '').includes(normalizar(c))) ?? null
  const c = lerCoordenada(html)
  const tel = /^tel:([+\d\s().-]+)/.exec(achar(/^tel:/) ?? '')?.[1]?.trim() ?? null
  const site = links.find((l) => /^https?:\/\//.test(l) && !/comprasparaguai|google\.|goo\.gl|facebook|instagram|whatsapp|wa\.me|youtube|tiktok|twitter|x\.com|t\.me|linkedin|apple\.com/.test(l)) ?? null
  return {
    slug, nome, endereco, lat: c?.lat ?? null, lon: c?.lon ?? null, horarioTexto: blocoH, semana: blocoH ? lerHorarioPt(blocoH) : null,
    telefone: tel, whatsapp: zap ? `+${zap}` : null, site, instagram: links.find((l) => /instagram\.com\/[^/]+/.test(l) && !/comprasparaguai/.test(l)) ?? null, cidade,
  }
}
