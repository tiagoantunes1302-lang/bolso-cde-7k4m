import type { Categoria } from './categorias.ts'
import { db, type MinhaLoja, type Preco, type Produto } from './db.ts'
import { lerHorarioOsm } from './horario.ts'
import { normalizar } from './texto.ts'

/** Preços copiados à mão de prints do Compras Paraguai. Cada leva entra uma vez só, sem passar por cima do que já foi anotado. */
export const LEVAS: { id: string; em: number; dia: string; lojas?: string[] }[] = [
  { id: 'perfumes-2026-12-30', em: Date.parse('2026-12-30T21:30:00-03:00'), dia: '30/12/2026' },
  { id: 'perfumes-2026-12-31', em: Date.parse('2026-12-31T16:39:00-03:00'), dia: '31/12/2026' },
  { id: 'perfumes-2026-12-31-b', em: Date.parse('2026-12-31T16:49:00-03:00'), dia: '31/12/2026' },
  { id: 'perfumes-2026-12-31-c', em: Date.parse('2026-12-31T18:08:00-03:00'), dia: '31/12/2026' },
  { id: 'perfumes-2026-12-31-d', em: Date.parse('2026-12-31T19:00:00-03:00'), dia: '31/12/2026' },
  { id: 'perfumes-2026-12-31-e', em: Date.parse('2026-12-31T19:20:00-03:00'), dia: '31/12/2026' },
  { id: 'lojas-2026-12-31', em: Date.parse('2026-12-31T19:40:00-03:00'), dia: '31/12/2026', lojas: ['amadeus'] },
]

interface Nova { nome: string; categoria?: Categoria; endereco?: string; lat?: number; lon?: number; whatsapp?: string; telefone?: string; horario?: string; obs?: string; fonte?: string }
const JEBAI = { lat: -25.510617, lon: -54.609762 }
const HIJAZI = { lat: -25.511128, lon: -54.609588 }
const SITE = 'Endereço do site da loja.'
/** Lojas que o OpenStreetMap não tem. O ponto é o do prédio; sem endereço seguro, fica sem ponto. */
export const LOJAS: Record<string, Nova> = {
  star: { nome: 'Star Company', endereco: 'Jebai Center, loja 2017, Calle Piribebuy', ...JEBAI, telefone: '+595 991 959017', whatsapp: '+595993085626', horario: 'Mo-Fr 07:00-16:00; Sa 06:30-15:00; Su off', obs: 'Tem outra loja no Shopping Paris, térreo, lojas 30 e 31.', fonte: SITE },
  amadeus: { nome: 'Amadeus', endereco: 'Jebai Center, 2º piso, Avenida Adrián Jara com Carlos A. López', ...JEBAI, telefone: '+595 61 514261', whatsapp: '+595992254904', horario: 'Mo-Fr 06:00-14:30; Sa 05:30-14:00; Su off', obs: 'O site dela lista o Rayhaan Elixir (referência 243749), sem eu conseguir ver o preço. Os outros perfumes eu não consegui conferir. Outros guias dizem que abre até 15h.', fonte: SITE },
  elegancia: { nome: 'Elegancia Company', endereco: 'Avenida Adrián Jara, Edificio Victoria', lat: -25.511148, lon: -54.611347, obs: 'A marca tem várias lojas na cidade. Confirme em qual está o perfume.', fonte: SITE },
  genove: { nome: 'Genove', endereco: 'Shopping Hijazi, Avenida Carlos Antonio López', ...HIJAZI, obs: 'O site da loja só diz a avenida. O prédio veio de guias de compras: confirme.', fonte: 'Endereço de guias de compras.' },
  prime: { nome: 'Prime Shop', endereco: 'Shopping Hijazi, 4º piso, sala 417', ...HIJAZI, whatsapp: '+595981151928', fonte: SITE },
  connect: { nome: 'Connect Imports', endereco: 'Jebai Center, 5º piso, loja 3434-A', ...JEBAI, whatsapp: '+595987145546', horario: 'Mo-Fr 07:00-16:00; Sa 07:00-14:30', fonte: SITE },
  extra: { nome: 'Extra Shop', endereco: 'Jebai Center, loja 2016', ...JEBAI, telefone: '+595 983 222219', fonte: SITE },
  total: { nome: 'Total Shop', endereco: 'Jebai Center, 2º piso, sala 3171', ...JEBAI, whatsapp: '+595982340418', fonte: SITE },
  asm: { nome: 'ASM Importados', endereco: 'Jebai Center, local 7', ...JEBAI, fonte: SITE },
  open: { nome: 'Open Eletrônicos', categoria: 'eletronicos', endereco: 'Jebai Center, 1º piso, sala 3076', ...JEBAI, fonte: SITE },
  genz: { nome: 'GenZ Atacado', endereco: 'Jebai Center, 3º piso', ...JEBAI, obs: 'Esta é a loja de atacado. A GenZ tem outra na Calle Boquerón, entre Monseñor Rodríguez e Adrián Jara.', fonte: SITE },
  go: { nome: 'Go Shop', endereco: 'Jebai, lado de fora, loja 3233, em frente à Cell Shop', ...JEBAI, fonte: SITE },
  alborada: { nome: 'Alborada', categoria: 'eletronicos', endereco: 'Lai Lai Center, 2º piso, Avenida Adrián Jara', lat: -25.51075, lon: -54.60907, fonte: SITE },
  babilonia: { nome: 'Babilônia', endereco: 'Shopping Vendôme, 2º piso', lat: -25.511513, lon: -54.609084, whatsapp: '+595992271555', horario: 'Mo-Sa 06:30-15:30', fonte: SITE },
  intershop: { nome: 'Intershop', categoria: 'eletronicos', endereco: 'Edificio DFS, Itá Ybaté com Adrián Jara', lat: -25.510726, lon: -54.608589, whatsapp: '+595984113739', fonte: SITE },
  epic: { nome: 'Epic Importados', endereco: 'Shopping Uniamérica', telefone: '+595 981 087269', horario: 'Mo-Sa 06:30-15:45', fonte: SITE },
  agatres: { nome: 'Agatres', endereco: 'Shopping Cataratas, 4º piso, Calle Itá Ybaté', obs: 'O site da loja diz que só vende no atacado. Pergunte antes de ir.', fonte: SITE },
  ponto: { nome: 'Ponto Com', endereco: 'Rubio Ñu, perto da Itá Ybaté', obs: 'Outros guias dizem Avenida Adrián Jara. Confirme antes de ir.', fonte: 'Endereço de guia de compras.' },
  ngp: { nome: 'NGP Farma', categoria: 'farmacia', endereco: 'Rubio Ñu', fonte: SITE },
  megaeletro: { nome: 'Mega Eletro', categoria: 'eletronicos', obs: 'Não achei um endereço seguro. Não é o mesmo anúncio da Mega Eletrônicos.' },
  boxi: { nome: 'Boxi Importados', obs: 'Não achei o endereço.' },
  avanza: { nome: 'Avanza', obs: 'Não achei o endereço.' },
  world: { nome: 'World Importados', obs: 'Não achei o endereço.' },
  macedonia: { nome: 'Macedônia', categoria: 'outras', endereco: 'Avenida Monseñor Rodríguez 1018', telefone: '+595 61 510 060', whatsapp: '+595973252925', obs: 'Tem outras lojas no Shopping del Este e no Shopping Paris.', fonte: SITE },
  lg: { nome: 'LG Importados (Salto del Guairá)', endereco: 'Avenida Paraguay, Salto del Guairá', whatsapp: '+595983149717', obs: 'Atenção: fica em outra cidade, longe de Ciudad del Este.', fonte: SITE },
}
export const OSM: Record<string, string> = {
  nissei: 'osm:node/4539719073', cell: 'osm:node/4299261597', atacado: 'osm:node/12404860213', mega: 'osm:node/5609826322', newzone: 'osm:node/14099322984',
  atlantico: 'osm:node/14324426502', china: 'osm:way/1092722118', multipass: 'osm:way/500994386', madrid: 'osm:way/501016095',
}

const SEM_NOME = 'O nome do produto estava cortado no print. Confira.'
const noSite = (n: number, dia = '30/12') => `Mesmo preço no site da loja em ${dia}, com ${n} em estoque.`
type Linha = [loja: string, usd: number, obs?: string, variacao?: string]
export const PERFUMES: { id: string; nome: string; precos: Linha[]; leva?: number; site?: true }[] = [
  { id: 'amber-empire', nome: 'French Avenue Amber Empire 100 ml', precos: [['star', 29, noSite(1371)], ['genove', 35, '', 'Atacado'], ['elegancia', 36], ['genove', 37], ['lg', 38]] },
  { id: 'aether', nome: 'French Avenue Aether Extrait 100 ml', precos: [['star', 26, noSite(171)], ['mega', 26], ['intershop', 28.5], ['agatres', 29], ['ponto', 30], ['nissei', 30.75], ['elegancia', 32], ['madrid', 32.5], ['china', 39]] },
  { id: 'muharib', nome: 'Maison Asrar Muharib 100 ml', precos: [['atacado', 48], ['star', 48.5, noSite(133)], ['ponto', 49], ['nissei', 53]] },
  { id: 'majesty', nome: 'Maison Asrar Majesty Royal Collection 100 ml', precos: [['mega', 47], ['megaeletro', 47], ['connect', 47], ['asm', 50]] },
  { id: 'hawas-verde', nome: 'Rasasi Hawas Verde 100 ml', precos: [['star', 28.4, `${noSite(3)} Pode acabar.`], ['intershop', 29], ['go', 29, SEM_NOME], ['genove', 32], ['lg', 38]] },
  { id: 'rayhaan-elixir', nome: 'Rayhaan Elixir 100 ml', precos: [['star', 16.8, noSite(1137)], ['atacado', 17.99], ['ponto', 22], ['genz', 27], ['cell', 35]] },
  { id: 'supremacy', nome: "Afnan Supremacy Collector's Edition 100 ml", precos: [['star', 44, noSite(224)], ['total', 44], ['prime', 44.49], ['world', 44.5], ['epic', 45.9], ['babilonia', 50], ['boxi', 51], ['cell', 51], ['multipass', 51.5], ['avanza', 53.9]] },
  { id: 'blind-ecstasy', nome: 'Bidaya Blind Ecstasy 100 ml', precos: [['extra', 26], ['star', 26.9, noSite(26)], ['open', 26.9, SEM_NOME], ['connect', 28], ['total', 28], ['cell', 29], ['newzone', 29], ['nissei', 30], ['ngp', 32]] },
  { id: 'cafe-citadel', nome: 'Aurora Scents Café Citadel 100 ml', precos: [['star', 26, `${noSite(9)} Pode acabar.`], ['alborada', 26], ['newzone', 28], ['atlantico', 28], ['china', 32]] },
  { id: 'vanilla-espresso', nome: 'Aurora Scents Vanilla Espresso 100 ml', precos: [['genz', 30], ['china', 32], ['genove', 36, '', 'Atacado'], ['genove', 39]] },
  { id: 'black-obsidian', nome: 'Aurora Scents Black Obsidian 100 ml', precos: [['epic', 46], ['atlantico', 50], ['lg', 57.58], ['genove', 60, '', 'Atacado'], ['genove', 65]] },
  { id: 'khadlaj-island', nome: 'Khadlaj Island Extrait 100 ml', precos: [['genove', 32]] },
  { id: 'atmosphere', nome: 'Aurora Scents Atmosphere 100 ml', leva: 1, precos: [['star', 34, noSite(11, '31/12')], ['macedonia', 34], ['alborada', 35]] },
  { id: 'vanilla-porn', nome: 'Bidaya Vanilla Porn 100 ml', leva: 2, precos: [['babilonia', 32, noSite(13, '31/12')]] },
  { id: 'mahd-extrait', nome: 'Arabiyat Prestige Mahd Al Dhahab Extrait 60 ml', leva: 3, precos: [['atacado', 40]] },
  { id: 'mahd-edp', nome: 'Arabiyat Prestige Mahd Al Dhahab EDP 100 ml', leva: 3, precos: [['star', 41.4, `${noSite(1, '31/12')} Pode acabar.`], ['atacado', 41.5], ['genove', 42, '', 'Atacado'], ['genove', 45]] },
  { id: 'belgravia', nome: 'Maison Asrar Belgravia Royal Collection 100 ml', leva: 4, precos: [['star', 61.9, noSite(416)], ['mega', 62], ['genz', 62], ['ponto', 63], ['nissei', 68]] },
  { id: 'kingdom', nome: 'Lattafa The Kingdom masculino 100 ml', leva: 4, precos: [['star', 20.3, 'É o da caixa branca. O da caixa bege é o feminino. Tinha 581 em estoque em 31/12.'], ['alborada', 22], ['atlantico', 23], ['madrid', 23.5], ['ponto', 25]] },
  { id: 'turathi-blue', nome: 'Afnan Turathi Blue 90 ml', leva: 4, precos: [['elegancia', 32], ['prime', 35.5], ['asm', 37], ['go', 39]] },
  { id: 'terra', nome: 'Rayhaan Terra 100 ml', leva: 5, precos: [['mega', 19], ['megaeletro', 19], ['epic', 20], ['china', 23.5], ['lg', 30]] },
  { id: 'cdn-elite', nome: 'Armaf Club de Nuit Élite 105 ml', leva: 5, precos: [['star', 30.7, noSite(2976)], ['genz', 31.5], ['ponto', 32], ['cell', 45]] },
  { id: 'faris', nome: 'Maison Asrar Faris Al Arab 100 ml', leva: 4, site: true, precos: [['prime', 39.89, 'Preço em dólar. Em guarani, com imposto, sai mais caro.'], ['star', 43, 'Tinha 12 em estoque em 31/12.'], ['atacado', 43]] },
]

/** A loja vende, mas eu não vi o preço. */
export const SEM_PRECO: Record<string, string[]> = { 'cp:amadeus': ['rayhaan-elixir'] }

const POR_NOME = new Map(PERFUMES.map((x) => [normalizar(x.nome), x.id]))
/** Qual perfume da lista pronta é este produto, mesmo que a pessoa tenha mudado o nome ou cadastrado por conta própria. */
export const idPerfume = (p: Produto): string | undefined => (p.id.startsWith('cp:') ? p.id.slice(3) : POR_NOME.get(normalizar(p.nome)))

/** Devolve quantos preços entraram; null se não havia leva nova. */
export async function aplicarPacote(): Promise<{ produtos: number; precos: number } | null> {
  return db.transaction('rw', [db.kv, db.produtos, db.precos, db.minhasLojas], async () => {
    const feitos = ((await db.kv.get('pacotes'))?.valor as string[] | undefined) ?? []
    const total = { produtos: 0, precos: 0 }
    for (const [i, leva] of LEVAS.entries()) {
      if (feitos.includes(leva.id)) continue
      const daLeva = PERFUMES.filter((x) => (x.leva ?? 0) === i)
      const usadas = new Set<string>([...(leva.lojas ?? []), ...daLeva.flatMap((x) => x.precos.map(([l]) => l))])
      const minhas = await db.minhasLojas.toArray()
      const produtos = await db.produtos.toArray()
      const idLoja = new Map(Object.entries(OSM))
      const novas: MinhaLoja[] = []
      Object.entries(LOJAS).forEach(([k, l], n) => {
        if (!usadas.has(k)) return
        // loja que a pessoa já cadastrou com o mesmo nome continua sendo a dela
        const igual = minhas.find((m) => m.minha && m.nome && normalizar(m.nome) === normalizar(l.nome))
        idLoja.set(k, igual?.lojaId ?? `cp:${k}`)
        if (igual || minhas.some((m) => m.lojaId === `cp:${k}`)) return
        novas.push({
          lojaId: `cp:${k}`, minha: true, nome: l.nome, categoria: l.categoria ?? 'perfumaria', endereco: l.endereco ?? null, lat: l.lat ?? null, lon: l.lon ?? null,
          telefone: l.telefone ?? null, whatsapp: l.whatsapp ?? null, semana: lerHorarioOsm(l.horario), obs: l.obs ?? '', queroPassar: false, ordem: leva.em + n, visitada: false,
          fonteTexto: `${leva.lojas ? 'Incluída' : 'Vista no Compras Paraguai'} em ${leva.dia}.${l.fonte ? ` ${l.fonte}` : ''}`,
        })
      })
      await db.minhasLojas.bulkPut(novas)
      for (const [n, x] of daLeva.entries()) {
        const igual = produtos.find((p) => normalizar(p.nome) === normalizar(x.nome))
        const p: Produto = igual ? { ...igual, naLista: true } : { id: `cp:${x.id}`, nome: x.nome, links: [], criadoEm: leva.em + n, naLista: true, qtd: 1, lojaId: null, comprado: false }
        await db.produtos.put(p)
        const tem = await db.precos.where('produtoId').equals(p.id).toArray()
        const entram: Preco[] = x.precos.map(([loja, valor, obs = '', variacao = '']) => ({
          id: `cp:${x.id}:${loja}${variacao && ':atacado'}`, produtoId: p.id, lojaId: idLoja.get(loja)!, valor, moeda: 'USD' as const, variacao, obs, fotoId: null, em: leva.em, historico: [], origem: x.site ? 'site-da-loja' as const : 'compras-paraguai' as const,
        })).filter((a) => !tem.some((b) => b.lojaId === a.lojaId && normalizar(b.variacao) === normalizar(a.variacao)))
        await db.precos.bulkPut(entram)
        total.precos += entram.length
      }
      total.produtos += daLeva.length
      feitos.push(leva.id)
    }
    await db.kv.put({ chave: 'pacotes', valor: feitos })
    return total.produtos ? total : null
  })
}
