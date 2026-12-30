import { describe, expect, it } from 'vitest'
import { distanciaM, dentro, nomeDirecao, rumo, textoDistancia } from '../src/lib/geo.ts'
import { lerHorarioOsm, situacao } from '../src/lib/horario.ts'
import { nomeDoSlug, reconhecer } from '../src/lib/links.ts'
import { converter, formatar, lerPreco } from '../src/lib/moeda.ts'
import { pontuar } from '../src/lib/texto.ts'

describe('preço digitado', () => {
  it.each([
    ['1.299,90', 1299.9], ['1,299.90', 1299.9], ['1299,9', 1299.9], ['1299.90', 1299.9], ['1.299', 1299], ['1,299', 1299], ['12,5', 12.5],
    ['0,999', 1], ['0.99', 0.99], ['899', 899], ['US$ 1.050', 1050], ['1.234.567,89', 1234567.89], ['5,', 5],
  ])('dólar %s', (t, v) => expect(lerPreco(t, 'USD')).toBe(v))
  it.each([['7.500.000', 7500000], ['7,500,000', 7500000], ['150.000', 150000], ['85000', 85000], ['1.500.000,00', 1500000]])('guarani %s', (t, v) => expect(lerPreco(t, 'PYG')).toBe(v))
  it.each(['', 'abc', '0', '-5', '1a2', ','])('recusa %j', (t) => expect(lerPreco(t, 'USD')).toBeNull())
})

describe('moeda', () => {
  const t = { brl: 5, pyg: 6000 }
  it('converte passando pelo dólar', () => {
    expect(converter(100, 'USD', 'BRL', t)).toBe(500)
    expect(converter(500, 'BRL', 'PYG', t)).toBe(600000)
    expect(converter(600000, 'PYG', 'USD', t)).toBe(100)
  })
  it('formata em português', () => {
    expect(formatar(1299.9, 'USD')).toBe('US$ 1.299,90')
    expect(formatar(899, 'USD')).toBe('US$ 899')
    expect(formatar(7500000, 'PYG')).toBe('G$ 7.500.000')
  })
})

describe('links', () => {
  it('comparação tem um sublinhado', () => expect(reconhecer('https://www.comprasparaguai.com.br/celular-apple-iphone-17-256gb_58123/')).toEqual({ tipo: 'comparacao', url: 'https://www.comprasparaguai.com.br/celular-apple-iphone-17-256gb_58123/', nome: 'Celular Apple iPhone 17 256GB', codigo: '58123' }))
  it('oferta tem dois', () => expect(reconhecer('comprasparaguai.com.br/perfume-lattafa-asad-100ml__998877/?utm_source=x')).toMatchObject({ tipo: 'oferta', nome: 'Perfume Lattafa Asad 100ml', codigo: '998877' }))
  it('loja', () => expect(reconhecer('https://www.comprasparaguai.com.br/lojas/cell-shop/')).toMatchObject({ tipo: 'loja', slug: 'cell-shop', nome: 'Cell Shop' }))
  it('acha o link no meio do texto compartilhado', () => expect(reconhecer('Olha isso: https://www.comprasparaguai.com.br/jbl-flip-6_123/ barato')).toMatchObject({ tipo: 'comparacao', nome: 'JBL Flip 6' }))
  it('outro site guarda o link', () => expect(reconhecer('https://loja.exemplo.com/p/fone-sony-wh-1000xm5-1234567')).toMatchObject({ tipo: 'outro-site', nome: 'Fone Sony Wh 1000XM5' }))
  it('site parecido não passa por Compras Paraguai', () => expect(reconhecer('https://comprasparaguai.com.br.golpe.com/iphone-17_1/')).toMatchObject({ tipo: 'outro-site' }))
  it('texto', () => expect(reconhecer('  iphone 17   256gb ')).toEqual({ tipo: 'texto', nome: 'iphone 17 256gb' }))
  it('linha vazia', () => expect(reconhecer('  ')).toBeNull())
  it('nome com acento codificado', () => expect(nomeDoSlug('t%C3%AAnis-nike')).toBe('Tênis Nike'))
})

describe('busca', () => {
  it('ignora acento e aceita erro pequeno', () => {
    expect(pontuar('eletronicos', 'Mega Eletrônicos')).toBeGreaterThan(0)
    expect(pontuar('monaliza', 'Monalisa')).toBeGreaterThan(0)
    expect(pontuar('nisei', 'Nissei')).toBeGreaterThan(0)
    expect(pontuar('cellshop', 'Cell Shop')).toBeGreaterThan(0)
  })
  it('não confunde modelos', () => {
    expect(pontuar('iphone 17', 'iPhone 16 128GB')).toBe(0)
    expect(pontuar('iphone 256gb', 'iPhone 17 128GB')).toBe(0)
  })
})

describe('distância', () => {
  const a = { lat: -25.511024, lon: -54.609604 }
  it('100 m para o norte', () => {
    const b = { lat: a.lat + 100 / 111195, lon: a.lon }
    expect(distanciaM(a, b)).toBeCloseTo(100, 0)
    expect(nomeDirecao(rumo(a, b))).toBe('norte')
  })
  it('texto', () => { expect(textoDistancia(47.4)).toBe('47 m'); expect(textoDistancia(347)).toBe('350 m'); expect(textoDistancia(1840)).toBe('1,8 km') })
  it('dentro do polígono', () => { const q = [[[0, 0], [2, 0], [2, 2], [0, 2]]]; expect(dentro({ lat: 1, lon: 1 }, q)).toBe(true); expect(dentro({ lat: 3, lon: 1 }, q)).toBe(false) })
})

describe('aberta agora, no horário de Brasília', () => {
  const s = lerHorarioOsm('Mo-Fr 07:00-16:00; Sa 07:00-12:00')!
  const em = (iso: string) => situacao(s, new Date(iso)) // UTC-3
  it('aberta', () => expect(em('2026-12-30T17:30:00Z')).toEqual({ aberta: true, texto: 'Aberta até 16h' }))
  it('avisa quando falta uma hora ou menos', () => expect(em('2026-12-30T18:25:00Z')).toEqual({ aberta: true, texto: 'Fecha em 35 min', breve: true }))
  it('fecha na hora certa', () => expect(em('2026-12-30T19:00:00Z')).toEqual({ aberta: false, texto: 'Fechada, abre amanhã às 7h' }))
  it('antes de abrir', () => expect(em('2026-12-30T09:30:00Z').texto).toBe('Fechada, abre às 7h'))
  it('domingo', () => expect(em('2027-01-03T15:00:00Z')).toEqual({ aberta: false, texto: 'Fechada, abre amanhã às 7h' }))
  it('sem horário não chuta', () => expect(situacao(null).aberta).toBeNull())
  it('vira a noite', () => expect(situacao(lerHorarioOsm('Mo-Su 17:00-02:00'), new Date('2026-12-30T04:00:00Z')).aberta).toBe(true))
  it('formatos do mapa', () => {
    expect(lerHorarioOsm('07:00-16:00')![0]).toEqual([[420, 960]])
    expect(lerHorarioOsm('Mo-Fr 08:00-12:00,13:00-18:00, Sa 08:30-12:30')![6]).toEqual([[510, 750]])
    expect(lerHorarioOsm('Mo-Sa 07:00-19:00; Su,PH 07:00-17:00')![0]).toEqual([[420, 1020]])
    expect(lerHorarioOsm('24/7')![3]).toEqual([[0, 1440]])
    expect(lerHorarioOsm('Mo-Fr sunrise-sunset')).toBeNull()
  })
})
