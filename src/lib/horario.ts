/** Sete dias, começando no domingo. Cada faixa é [abre, fecha] em minutos; passa de 1440 se virar a noite. */
export type Semana = [number, number][][]

const DIAS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
export const NOMES_DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

function lerDias(txt: string): number[] | null {
  const dias: number[] = []
  for (const parte of txt.split(',').map((x) => x.trim())) {
    if (parte === 'PH' || parte === '') continue
    const [a, b] = parte.split('-')
    const i = DIAS.indexOf(a!)
    if (i < 0) return null
    if (b === undefined) dias.push(i)
    else {
      const f = DIAS.indexOf(b)
      if (f < 0) return null
      for (let d = i; ; d = (d + 1) % 7) {
        dias.push(d)
        if (d === f) break
      }
    }
  }
  return dias
}

/** Lê o formato opening_hours do OpenStreetMap. O que não entende vira null, nunca um palpite. */
export function lerHorarioOsm(txt: string | undefined): Semana | null {
  if (!txt) return null
  const semana: Semana = [[], [], [], [], [], [], []]
  if (txt.trim() === '24/7') return semana.map(() => [[0, 1440]])
  for (const regra of txt.split(/;|(?<=\d),\s*(?=[A-Z])/).map((r) => r.trim()).filter(Boolean)) {
    const m = /^((?:[A-Z][a-zH](?:-[A-Z][a-z])?(?:,\s*)?)+)?\s*(off|closed|[\d:,\-\s]+)$/.exec(regra)
    if (!m) return null
    const dias = m[1] ? lerDias(m[1]) : [0, 1, 2, 3, 4, 5, 6]
    if (!dias) return null
    let faixas: [number, number][] = []
    if (!/off|closed/.test(m[2]!)) {
      const vistos = new Set<string>()
      for (const f of m[2]!.split(',').map((x) => x.trim())) {
        const h = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(f)
        if (!h) return null
        if (vistos.has(f)) continue
        vistos.add(f)
        const ini = Number(h[1]) * 60 + Number(h[2])
        let fim = Number(h[3]) * 60 + Number(h[4])
        if (ini > 1440 || fim > 1440) return null
        if (fim <= ini) fim += 1440
        faixas.push([ini, fim])
      }
    }
    for (const d of dias) semana[d] = faixas.map((f) => [...f])
  }
  return semana.some((d) => d.length) ? semana : null
}

export function agoraEm(data: Date): { dia: number; min: number } {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(data)
  const v = (t: string) => p.find((x) => x.type === t)!.value
  return { dia: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(v('weekday')), min: Number(v('hour')) * 60 + Number(v('minute')) }
}

const hm = (m: number) => {
  const x = m % 1440
  return `${Math.floor(x / 60)}h${x % 60 ? String(x % 60).padStart(2, '0') : ''}`
}

export interface Situacao { aberta: boolean | null; texto: string; breve?: boolean }
const aberta = (falta: number, f: number): Situacao => (falta <= 60 ? { aberta: true, texto: `Fecha em ${falta} min`, breve: true } : { aberta: true, texto: `Aberta até ${hm(f)}` })

export function situacao(semana: Semana | null, data = new Date()): Situacao {
  if (!semana) return { aberta: null, texto: 'Horário não informado' }
  const { dia, min } = agoraEm(data)
  const ontem = (dia + 6) % 7
  for (const [, f] of semana[ontem]!) if (f > 1440 && min < f - 1440) return aberta(f - 1440 - min, f)
  for (const [i, f] of semana[dia]!) {
    if (min >= i && min < f) return i === 0 && f === 1440 ? { aberta: true, texto: 'Aberta 24 horas' } : aberta(f - min, f)
  }
  for (const [i] of semana[dia]!) if (min < i) return { aberta: false, texto: `Fechada, abre às ${hm(i)}` }
  for (let k = 1; k <= 7; k++) {
    const d = (dia + k) % 7
    const f = semana[d]![0]
    if (f) return { aberta: false, texto: `Fechada, abre ${k === 1 ? 'amanhã' : NOMES_DIAS[d]} às ${hm(f[0])}` }
  }
  return { aberta: false, texto: 'Fechada' }
}

export function textoDia(faixas: [number, number][]): string {
  return faixas.length ? faixas.map(([a, b]) => (a === 0 && b === 1440 ? '24 horas' : `${hm(a)} às ${hm(b)}`)).join(' e ') : 'fechada'
}
