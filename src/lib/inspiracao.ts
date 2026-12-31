import type { Produto } from './db.ts'
import { idPerfume, OSM } from './pacote.ts'

/** Vem de avaliações de quem usa e de lojas, lidas em 31/12/2026. As marcas não dizem em quem se inspiram. */
export interface Original { nome: string; marca: string; onde?: [loja: string, usd: number]; resumo?: string }
export const ORIGINAIS: Record<string, Original> = {
  'drunk-lovers': { nome: 'Drunk Lovers', marca: 'Borntostandout', resumo: 'O mais parecido é o Mahd Extrait, mas ele dura pouco. O Mahd EDP é bem parecido e costuma durar mais.' },
  'blonde-amber': { nome: 'Blonde Amber', marca: 'Clive Christian', onde: ['atacado', 430], resumo: 'No cheiro e na duração é quase empate, e as opiniões se dividem. O Amber Empire é mais forte e apimentado. O Faris é mais doce e suave.' },
  'bal-afrique': { nome: 'Bal d’Afrique Absolu', marca: 'Byredo', onde: ['star', 380] },
  outlands: { nome: 'Outlands', marca: 'Amouage' },
  'wild-vetiver': { nome: 'Wild Vetiver', marca: 'Creed', onde: ['star', 490] },
  greenley: { nome: 'Greenley', marca: 'Parfums de Marly', onde: ['atacado', 220] },
  naxos: { nome: 'Naxos', marca: 'Xerjoff', onde: ['star', 133] },
  tygar: { nome: 'Tygar', marca: 'Bvlgari', onde: ['star', 490], resumo: 'O Majesty Royal costuma ser apontado como o mais parecido. O Turathi Blue é mais barato, e as opiniões sobre a duração variam muito.' },
  torino21: { nome: 'Torino 21', marca: 'Xerjoff', onde: ['star', 144] },
  'le-male-elixir': { nome: 'Le Male Elixir', marca: 'Jean Paul Gaultier', onde: ['star', 91.95], resumo: 'O The Kingdom leva vantagem: mais gente diz que ele dura bastante. O Rayhaan é mais doce, custa menos e, para alguns, é o mais parecido.' },
  'aventus-absolu': { nome: 'Absolu Aventus', marca: 'Creed' },
  'imperial-valley': { nome: 'Imperial Valley', marca: 'Gissah' },
  'le-beau': { nome: 'Le Beau Le Parfum', marca: 'Jean Paul Gaultier' },
  'vanilla-powder': { nome: 'Vanilla Powder', marca: 'Matière Première', onde: ['star', 340] },
  'platine-prive': { nome: "L'Homme Idéal Platine Privé", marca: 'Guerlain' },
  'club-black': { nome: 'Club Black', marca: 'Mercedes-Benz' },
  'invictus-aqua': { nome: 'Invictus Aqua', marca: 'Paco Rabanne', onde: ['star', 85] },
}

/** sim: várias fontes concordam. talvez: pouca evidência. lembra: não é cópia conhecida, só o mais comparado. */
export type Certeza = 'sim' | 'talvez' | 'lembra'
export const PREFIXO: Record<Certeza, string> = { sim: 'Inspirado em', talvez: 'Talvez inspirado em', lembra: 'Lembra' }
export const INSPIRA: Record<string, { de: string; curto: string; certeza: Certeza; nota: string }> = {
  'amber-empire': { de: 'blonde-amber', curto: 'Amber Empire', certeza: 'sim', nota: 'Mais forte e apimentado no começo.' },
  faris: { de: 'blonde-amber', curto: 'Faris Al Arab', certeza: 'sim', nota: 'Mais doce e frutado, com cereja e baunilha.' },
  'mahd-extrait': { de: 'drunk-lovers', curto: 'Mahd Extrait', certeza: 'sim', nota: 'O mais parecido, segundo quem usa. Dura umas 4 a 6 horas.' },
  'mahd-edp': { de: 'drunk-lovers', curto: 'Mahd EDP', certeza: 'sim', nota: 'Bem parecido. Vários dizem que dura mais que o original.' },
  'blind-ecstasy': { de: 'drunk-lovers', curto: 'Blind Ecstasy', certeza: 'talvez', nota: 'Poucas opiniões de quem usa. Sinta antes de comprar.' },
  belgravia: { de: 'bal-afrique', curto: 'Belgravia', certeza: 'sim', nota: 'Quase igual para muitos. Tem mais caramelo que o original.' },
  terra: { de: 'outlands', curto: 'Terra', certeza: 'sim', nota: 'Bem parecido, só que mais simples. A maioria diz que dura bastante.' },
  'cdn-elite': { de: 'wild-vetiver', curto: 'Club de Nuit Élite', certeza: 'sim', nota: 'O começo é mais forte, depois fica quase igual. Uns dizem 5 horas, outros 10.' },
  aether: { de: 'greenley', curto: 'Aether', certeza: 'sim', nota: 'Muito parecido. A duração é fraca para alguns.' },
  muharib: { de: 'naxos', curto: 'Muharib', certeza: 'sim', nota: 'Tem mais tabaco e menos limão que o original.' },
  majesty: { de: 'tygar', curto: 'Majesty Royal', certeza: 'sim', nota: 'É o mais citado. Alguns também lembram do Vibrato, da Sospiro.' },
  'turathi-blue': { de: 'tygar', curto: 'Turathi Blue', certeza: 'sim', nota: 'Parecido, mas menos suave. A duração varia muito de pessoa para pessoa.' },
  'hawas-verde': { de: 'torino21', curto: 'Hawas Verde', certeza: 'sim', nota: 'Também lembra o Pacific Chill, da Louis Vuitton.' },
  kingdom: { de: 'le-male-elixir', curto: 'The Kingdom', certeza: 'sim', nota: 'Menos doce e mais apimentado. Dura mais, segundo mais gente.' },
  'rayhaan-elixir': { de: 'le-male-elixir', curto: 'Rayhaan Elixir', certeza: 'sim', nota: 'Mais doce e simples. Alguns reclamam que dura pouco.' },
  supremacy: { de: 'aventus-absolu', curto: 'Supremacy Collector’s', certeza: 'sim', nota: 'Há quem ache mais perto do Aventus comum.' },
  'cafe-citadel': { de: 'imperial-valley', curto: 'Café Citadel', certeza: 'sim', nota: 'É o mais citado por lojas e por quem usa.' },
  'khadlaj-island': { de: 'le-beau', curto: 'Khadlaj Island', certeza: 'sim', nota: 'Quase todos apontam este.' },
  'vanilla-porn': { de: 'vanilla-powder', curto: 'Vanilla Porn', certeza: 'talvez', nota: 'Só uma loja diz isso. Não achei opinião de quem usa.' },
  'black-obsidian': { de: 'platine-prive', curto: 'Black Obsidian', certeza: 'lembra', nota: 'Não é cópia conhecida. Um usuário acha uns 60% parecido.' },
  'vanilla-espresso': { de: 'club-black', curto: 'Vanilla Espresso', certeza: 'lembra', nota: 'Não é cópia conhecida. Um usuário acha parecido, só que mais leve.' },
  atmosphere: { de: 'invictus-aqua', curto: 'Atmosphere', certeza: 'lembra', nota: 'Não é cópia conhecida. A comparação é pelos ingredientes.' },
}
const ORDEM = Object.keys(INSPIRA)
/** O mais indicado primeiro, na ordem da lista acima. */
export const ordem = (p: Produto) => ORDEM.indexOf(idPerfume(p) ?? '')
export const inspiracao = (p: Produto) => INSPIRA[idPerfume(p) ?? '']
export const originalDe = (p: Produto): string | undefined => inspiracao(p)?.de
export const idLojaDe = (k: string) => OSM[k] ?? `cp:${k}`
