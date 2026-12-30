/** Junta OpenStreetMap e (se existir) Compras Paraguai em public/dados/lojas.json e escreve o relatório. */
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { categoriaDe } from '../src/lib/categorias.ts'
import { AREA_MAPA, CENTRO_CDE, dentro, distanciaM } from '../src/lib/geo.ts'
import type { ArquivoLojas, LojaBase } from '../src/lib/lojas.ts'
import { normalizar } from '../src/lib/texto.ts'
import type { LojaCp } from './leitura-cp.ts'

const osm = JSON.parse(await readFile('dados/osm.json', 'utf8')) as { baixadoEm: string; foraDaCidade: number; repetidas: number; cotacao: ArquivoLojas['cotacao']; lojas: LojaBase[] }
const cp = (await readFile('dados/compras-paraguai.json', 'utf8').then(JSON.parse, () => null)) as null | { coletadoEm: string; encontradas: number; bloqueio: string | null; falhas: { caminho: string; motivo: string }[]; lojas: LojaCp[] }
const limite = JSON.parse(await readFile('dados/limite-cde.json', 'utf8')).aneis as number[][][]

const lojas = osm.lojas.map((l) => ({ ...l }))
let unidas = 0
const foraCp: string[] = []
for (const c of cp?.lojas ?? []) {
  const temPonto = c.lat !== null && c.lon !== null
  const p = { lat: c.lat ?? 0, lon: c.lon ?? 0 }
  if ((c.cidade && normalizar(c.cidade) !== 'ciudad del este') || (!c.cidade && temPonto && distanciaM(p, CENTRO_CDE) > 60_000)) { foraCp.push(c.nome); continue }
  // só une com nome igual e a menos de 150 m; o id do OSM fica, para não soltar as anotações
  const igual = temPonto ? lojas.find((l) => l.lat !== null && normalizar(l.nome) === normalizar(c.nome) && distanciaM({ lat: l.lat, lon: l.lon! }, p) < 150) : undefined
  const dados = { endereco: c.endereco, semana: c.semana, horarioTexto: c.horarioTexto, telefone: c.telefone, whatsapp: c.whatsapp, site: c.site, instagram: c.instagram }
  if (igual) {
    unidas++
    for (const [k, v] of Object.entries(dados)) if (v !== null) (igual as unknown as Record<string, unknown>)[k] = v
    Object.assign(igual, { fonte: 'osm+compras-paraguai', slug: c.slug, lat: c.lat, lon: c.lon, registro: cp!.coletadoEm.slice(0, 10), link: `https://www.comprasparaguai.com.br/lojas/${c.slug}/` })
    continue
  }
  lojas.push({
    id: `cp:${c.slug}`, nome: c.nome, categoria: categoriaDe(undefined, normalizar(c.nome), false), lat: c.lat, lon: c.lon, ...dados,
    registro: cp!.coletadoEm.slice(0, 10), fonte: 'compras-paraguai', link: `https://www.comprasparaguai.com.br/lojas/${c.slug}/`, slug: c.slug,
    suspeita: temPonto && !dentro(p, limite),
  })
}
const nomes = new Set(lojas.map((l) => l.id))
if (nomes.size !== lojas.length) throw new Error('há ids repetidos')
const foraDoMapa = lojas.filter((l) => l.lat !== null && (l.lat < AREA_MAPA.sul || l.lat > AREA_MAPA.norte || l.lon! < AREA_MAPA.oeste || l.lon! > AREA_MAPA.leste))

const versao = createHash('sha1').update(JSON.stringify([lojas, osm.cotacao])).digest('hex').slice(0, 10)
await writeFile('public/dados/lojas.json', JSON.stringify({ versao, geradoEm: cp && cp.coletadoEm > osm.baixadoEm ? cp.coletadoEm : osm.baixadoEm, cotacao: osm.cotacao, lojas } satisfies ArquivoLojas))

const falta = (k: keyof LojaBase) => lojas.filter((l) => l[k] === null).length
const anos = Object.entries(Object.groupBy(lojas, (l) => (l.registro ?? '????').slice(0, 4))).sort()
await writeFile('RELATORIO-DADOS.md', `# Relatório dos dados

Gerado por \`scripts/montar-lojas.ts\`. Versão \`${versao}\`.

| | |
|---|---|
| Lojas no app | ${lojas.length} |
| Com coordenada | ${lojas.length - falta('lat')} |
| Coordenada suspeita (fora do município) | ${lojas.filter((l) => l.suspeita).length} |
| Fora da área do mapa offline | ${foraDoMapa.length} |

## Fontes

- **OpenStreetMap**, baixado em ${osm.baixadoEm.slice(0, 10)}: ${osm.lojas.length} lojas dentro do limite do município de Ciudad del Este. ${osm.foraDaCidade} ficaram de fora por estarem em Foz do Iguaçu, Presidente Franco ou Hernandarias. ${osm.repetidas} repetidas (mesmo nome a menos de 80 m) foram unidas.
- **Compras Paraguai**: ${cp ? `${cp.lojas.length} de ${cp.encontradas} lojas lidas em ${cp.coletadoEm.slice(0, 10)}; ${unidas} unidas a lojas do OpenStreetMap; ${foraCp.length} de outras cidades deixadas de fora; ${cp.falhas.length} falhas${cp.bloqueio ? `; coleta interrompida por bloqueio (${cp.bloqueio})` : ''}.` : 'nada coletado. O site respondeu com um desafio anti-robô (HTTP 403, `cf-mitigated: challenge`) até no `robots.txt`, e a coleta não foi forçada.'}

Dólar em ${osm.cotacao.data}: R$ ${osm.cotacao.brl} (${osm.cotacao.fonteBrl}) e G$ ${osm.cotacao.pyg} (${osm.cotacao.fontePyg}).

## Campos que a fonte não informa

| Campo | Lojas sem o dado |
|---|---|
${(['endereco', 'horarioTexto', 'telefone', 'whatsapp', 'site', 'instagram'] as const).map((k) => `| ${k} | ${falta(k)} de ${lojas.length} |`).join('\n')}
| horário escrito, mas não entendido | ${lojas.filter((l) => l.horarioTexto && !l.semana).length} |

## Ano do último registro de cada loja

Lojas com registro antigo podem ter fechado ou mudado. O app mostra a data em cada uma.

| Ano | Lojas |
|---|---|
${anos.map(([a, l]) => `| ${a} | ${l!.length} |`).join('\n')}
${cp?.falhas.length ? `\n## Falhas\n\n${cp.falhas.map((f) => `- \`${f.caminho}\`: ${f.motivo}`).join('\n')}\n` : ''}`)
console.log(`public/dados/lojas.json: ${lojas.length} lojas, ${lojas.length - falta('lat')} com local.`)
