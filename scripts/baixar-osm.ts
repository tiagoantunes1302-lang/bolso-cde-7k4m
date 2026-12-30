/**
 * Traz lojas, galerias e shoppings de Ciudad del Este do OpenStreetMap e a cotação do dia.
 *   node scripts/baixar-osm.ts                      consulta a Overpass API
 *   node scripts/baixar-osm.ts --arquivo x.json     lê uma resposta já salva
 */
import { readFile, writeFile } from 'node:fs/promises'
import { categoriaDe, FORA } from '../src/lib/categorias.ts'
import { dentro, distanciaM } from '../src/lib/geo.ts'
import { lerHorarioOsm } from '../src/lib/horario.ts'
import type { LojaBase } from '../src/lib/lojas.ts'
import { normalizar } from '../src/lib/texto.ts'

interface Elemento {
  type: 'node' | 'way' | 'relation'; id: number; lat?: number; lon?: number
  center?: { lat: number; lon: number }; tags: Record<string, string>; timestamp?: string
}
const SERVIDORES = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]
const CAIXA = '(-25.56,-54.70,-25.47,-54.56)'
const CONSULTA = `[out:json][timeout:90];(nwr["shop"]["name"]${CAIXA};nwr["amenity"~"^(pharmacy|marketplace)$"]["name"]${CAIXA};nwr["building"]["name"]${CAIXA};);out meta center;`

async function baixar(): Promise<Elemento[]> {
  const i = process.argv.indexOf('--arquivo')
  if (i > 0) return JSON.parse(await readFile(process.argv[i + 1]!, 'utf8')).elements
  for (const s of SERVIDORES) {
    try {
      console.log('Consultando', s)
      const r = await fetch(s, {
        method: 'POST', body: new URLSearchParams({ data: CONSULTA }),
        headers: { 'User-Agent': 'mapa-de-bolso-cde/1.0' }, signal: AbortSignal.timeout(120_000),
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const e = (await r.json()).elements as Elemento[]
      if (e.length < 200) throw new Error(`resposta curta demais (${e.length} itens)`)
      return e
    } catch (e) {
      console.warn('  não deu:', (e as Error).message)
    }
  }
  throw new Error('Nenhum servidor da Overpass respondeu. O arquivo de lojas atual não foi alterado.')
}

const SERVICO_NO_NOME = /\b(escribania|estudio juridico|consultorio|seguros|cambios|aposta|apostal|bingo|lavadero|lava express|gomeria|eventos|banco|cooperativa|clinica|hotel|remax|coiffure|coifare|peluqueria|nails|estetica|inmobiliaria|inmobiliara|agencia|asistencia tecnica)\b/
const GALERIA_NO_NOME = /\b(shopping|galeria|galerias|centro comercial|importados)\b/

function aproveitar(e: Elemento): boolean {
  const t = e.tags
  const n = normalizar(t.name ?? '')
  if (!n || SERVICO_NO_NOME.test(n) || t['disused:shop'] || t.shop === 'no') return false
  if (t.shop) return !FORA.has(t.shop)
  if (t.amenity) return t.amenity === 'pharmacy' || t.amenity === 'marketplace'
  if (!t.building || t.building === 'construction' || t.office || t.tourism || t.leisure || t.craft || t.healthcare) return false
  return ['retail', 'commercial', 'mall'].includes(t.building) ? !/^(edificio|torre|banco)\b/.test(n) : GALERIA_NO_NOME.test(n)
}

const limite = JSON.parse(await readFile('dados/limite-cde.json', 'utf8')).aneis as number[][][]
const elementos = await baixar()
const lojas: LojaBase[] = []
let foraDaCidade = 0
let repetidas = 0
for (const e of elementos.toSorted((a, b) => Object.keys(b.tags ?? {}).length - Object.keys(a.tags ?? {}).length || a.id - b.id)) {
  if (!e.tags || !aproveitar(e)) continue
  const lat = e.lat ?? e.center?.lat
  const lon = e.lon ?? e.center?.lon
  if (lat === undefined || lon === undefined) continue
  if (!dentro({ lat, lon }, limite)) { foraDaCidade++; continue }
  const t = e.tags
  const nome = t.name!.trim()
  const chave = normalizar(nome)
  const nova: LojaBase = {
    id: `osm:${e.type}/${e.id}`, nome,
    categoria: t.amenity === 'pharmacy' ? 'farmacia' : t.amenity === 'marketplace' && !t.shop ? 'shopping' : categoriaDe(t.shop, chave, e.type !== 'node'),
    lat: +lat.toFixed(6), lon: +lon.toFixed(6),
    endereco: t['addr:street'] ? `${t['addr:street'].trim().replace(/,?\s*(Cd\.|Ciudad) del Este.*$/i, '')}${/^\D*\d{1,5}\D*$/.test(t['addr:housenumber'] ?? '') ? ', ' + t['addr:housenumber'] : ''}` : null,
    semana: lerHorarioOsm(t.opening_hours), horarioTexto: t.opening_hours ?? null,
    telefone: t.phone ?? t['contact:phone'] ?? t['contact:mobile'] ?? null,
    whatsapp: t['contact:whatsapp'] ?? null,
    site: t.website ?? t['contact:website'] ?? null,
    instagram: t['contact:instagram'] ?? null,
    registro: e.timestamp?.slice(0, 10) ?? null,
    fonte: 'osm', link: `https://www.openstreetmap.org/${e.type}/${e.id}`, slug: null, suspeita: false,
  }
  // a mesma loja costuma estar no mapa como ponto e como prédio
  const igual = lojas.find((l) => normalizar(l.nome) === chave && distanciaM({ lat: l.lat!, lon: l.lon! }, { lat, lon }) < 80)
  if (igual) {
    repetidas++
    for (const k of ['endereco', 'semana', 'horarioTexto', 'telefone', 'whatsapp', 'site', 'instagram'] as const)
      if (igual[k] === null) (igual as unknown as Record<string, unknown>)[k] = nova[k]
    if (igual.categoria === 'outras') igual.categoria = nova.categoria
    if ((nova.registro ?? '') > (igual.registro ?? '')) igual.registro = nova.registro
    continue
  }
  lojas.push(nova)
}
lojas.sort((a, b) => a.id.localeCompare(b.id))

/** Cotação: dólar em reais pelo Banco Central; guarani pela open.er-api.com. Sem resposta, mantém a anterior. */
async function cotacao() {
  const antiga = await readFile('dados/osm.json', 'utf8').then((x) => JSON.parse(x).cotacao, () => null)
  try {
    const d = (n: number) => {
      const [a, m, dia] = new Date(Date.now() - n * 864e5).toISOString().slice(0, 10).split('-')
      return `${m}-${dia}-${a}`
    }
    const ptax = await (await fetch(`https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@i,dataFinalCotacao=@f)?@i='${d(10)}'&@f='${d(0)}'&$format=json`, { signal: AbortSignal.timeout(30_000) })).json()
    const er = await (await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(30_000) })).json()
    const u = ptax.value.at(-1)
    if (!(u.cotacaoVenda > 1) || !(er.rates.PYG > 1000)) throw new Error('valor estranho')
    return { data: u.dataHoraCotacao.slice(0, 10), fonteBrl: 'Banco Central (PTAX venda)', fontePyg: 'open.er-api.com', brl: u.cotacaoVenda, pyg: Math.round(er.rates.PYG) }
  } catch (e) {
    if (!antiga) throw e
    console.warn('Cotação não atualizada:', (e as Error).message)
    return antiga
  }
}
await writeFile('dados/osm.json', JSON.stringify({ baixadoEm: new Date().toISOString(), foraDaCidade, repetidas, cotacao: await cotacao(), lojas }, null, 1))
console.log(`${lojas.length} lojas dentro do município, ${foraDaCidade} fora dele, ${repetidas} repetidas unidas.`)
