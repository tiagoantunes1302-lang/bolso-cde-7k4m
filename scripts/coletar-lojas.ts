/**
 * Coleta as lojas do Compras Paraguai, no seu computador.   npm run lojas:coletar
 *
 * - lê e respeita o robots.txt; uma página por vez, com pelo menos 10 s de intervalo (uns 45 min no total);
 * - guarda cada página em .cache/compras-paraguai: pode parar com Ctrl+C e rodar de novo, continua de onde parou;
 * - se o site responder com bloqueio ou captcha, para e avisa. Não tenta contornar.
 *
 * Opção: --atualizar  ignora páginas guardadas há mais de 7 dias.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { ehBloqueio, lerListaLojas, lerPaginaLoja, lerRobots, proibido, type LojaCp } from './leitura-cp.ts'

const SITE = 'https://www.comprasparaguai.com.br'
const CACHE = '.cache/compras-paraguai'
const ATUALIZAR = process.argv.includes('--atualizar')
class Bloqueado extends Error {}

let esperaS = 10
let regras: string[] = []
let ultima = 0

async function pegar(caminho: string): Promise<string> {
  const arq = `${CACHE}/${createHash('sha1').update(caminho).digest('hex')}.html`
  const s = await stat(arq).catch(() => null)
  if (s && !(ATUALIZAR && Date.now() - s.mtimeMs > 7 * 864e5)) return readFile(arq, 'utf8')
  if (proibido(caminho, regras)) throw new Error(`o robots.txt não permite ${caminho}`)
  const falta = ultima + esperaS * 1000 - Date.now()
  if (falta > 0) await new Promise((r) => setTimeout(r, falta))
  ultima = Date.now()
  const r = await fetch(SITE + caminho, {
    headers: { 'User-Agent': 'mapa-de-bolso-cde/1.0 (uso pessoal)', 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(40_000),
  })
  const html = await r.text()
  if (ehBloqueio(r.status, r.headers.get('cf-mitigated'), html)) throw new Bloqueado(`${caminho} respondeu ${r.status}`)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  await writeFile(arq, html)
  return html
}

await mkdir(CACHE, { recursive: true })
const falhas: { caminho: string; motivo: string }[] = []
const lojas: LojaCp[] = []
let bloqueio: string | null = null
const slugs = new Set<string>()

try {
  const robots = lerRobots(await pegar('/robots.txt'))
  esperaS = robots.esperaS
  regras = robots.proibidos
  console.log(`robots.txt lido: ${esperaS} s entre páginas.`)
  try {
    lerListaLojas(await pegar('/lojas/?view=mapa&city=ciudad-del-este')).forEach((s) => slugs.add(s))
  } catch (e) {
    if (e instanceof Bloqueado) throw e
    console.warn('Página do mapa não ajudou:', (e as Error).message)
  }
  for (let p = 1; p <= 30; p++) {
    const antes = slugs.size
    const daPagina = lerListaLojas(await pegar(p === 1 ? '/lojas/' : `/lojas/?page=${p}`))
    daPagina.forEach((s) => slugs.add(s))
    console.log(`lista ${p}: ${daPagina.length} lojas (${slugs.size} no total)`)
    if (!daPagina.length || (p > 13 && slugs.size === antes)) break
  }
  if (!slugs.size) throw new Error('Nenhuma loja na lista: o site mudou e scripts/leitura-cp.ts precisa de ajuste.')
  let i = 0
  for (const slug of slugs) {
    i++
    const caminho = `/lojas/${slug}/`
    try {
      const l = lerPaginaLoja(slug, await pegar(caminho))
      lojas.push(l)
      console.log(`${i}/${slugs.size} ${l.nome}${l.lat === null ? ' (sem coordenada)' : ''}`)
    } catch (e) {
      if (e instanceof Bloqueado) throw e
      falhas.push({ caminho, motivo: (e as Error).message })
      console.warn(`${i}/${slugs.size} ${slug}: ${(e as Error).message}`)
    }
  }
} catch (e) {
  if (!(e instanceof Bloqueado)) throw e
  bloqueio = e.message
  console.error(`\nO site bloqueou o acesso automático (${e.message}). Parei aqui, sem tentar contornar.`)
}

if (lojas.length) {
  await writeFile('dados/compras-paraguai.json', JSON.stringify({ coletadoEm: new Date().toISOString(), encontradas: slugs.size, bloqueio, falhas, lojas }, null, 1))
  console.log(`\n${lojas.length} lojas guardadas, ${falhas.length} falhas.`)
} else {
  console.log('Nenhuma loja coletada. O arquivo de lojas do app continua como estava.')
}
