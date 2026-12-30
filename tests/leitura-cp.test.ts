/**
 * ATENÇÃO: o HTML abaixo é SINTÉTICO, escrito a partir da descrição do site (endereço das páginas, link do mapa, rótulos).
 * O site bloqueou o acesso automático, então não existe cópia real aqui. Quando houver, troque por ela.
 */
import { describe, expect, it } from 'vitest'
import { ehBloqueio, lerCoordenada, lerHorarioPt, lerListaLojas, lerPaginaLoja, lerRobots, proibido } from '../scripts/leitura-cp.ts'

const PAGINA = `<html><head><title>x</title></head><body><header><a href="/lojas/">Lojas</a></header><h1> Loja Exemplo </h1>
<h3>Endereço</h3><p>Av. Exemplo 123, Ciudad del Este</p><h3>Horário de atendimento</h3><p>Segunda a sexta das 7h às 16h</p><p>Sábado: 07:00 - 15:00</p>
<a href="https://www.google.com/maps?q=-25.511024,-54.609604">mapa</a><a href="https://wa.me/595900000000?text=oi">WhatsApp</a>
<a href="https://exemplo.com.py">site</a><a href="https://instagram.com/exemplo">insta</a></body></html>`

describe('leitura do Compras Paraguai (HTML sintético)', () => {
  it('página de loja', () => {
    const l = lerPaginaLoja('loja-exemplo', PAGINA)
    expect(l).toMatchObject({ nome: 'Loja Exemplo', endereco: 'Av. Exemplo 123, Ciudad del Este', lat: -25.511024, lon: -54.609604, whatsapp: '+595900000000', site: 'https://exemplo.com.py', cidade: 'Ciudad del Este' })
    expect(l.semana![1]).toEqual([[420, 960]])
    expect(l.semana![6]).toEqual([[420, 900]])
    expect(l.semana![0]).toEqual([])
  })
  it('campo ausente é null', () => expect(lerPaginaLoja('a', '<h1>Só Nome</h1>')).toMatchObject({ endereco: null, lat: null, horarioTexto: null, whatsapp: null, semana: null }))
  it('página diferente dá erro claro', () => expect(() => lerPaginaLoja('a', '<p>oi</p>')).toThrow(/pode ter mudado/))
  it('lista sem repetir e sem outros links', () => expect(lerListaLojas('<a href="/lojas/nissei/"><a href="https://www.comprasparaguai.com.br/lojas/nissei/?a=1"><a href="/lojas/?page=2"><a href="/lojas/casa-x/"><a href="https://outro.com/lojas/y/">')).toEqual(['nissei', 'casa-x']))
  it('coordenada só de link de mapa', () => {
    expect(lerCoordenada('<a href="https://www.google.com/maps/dir//-25.51,-54.60">')).toBeNull()
    expect(lerCoordenada('<a href="https://maps.google.com/?q=-25.5110%2C-54.6096">')).toEqual({ lat: -25.511, lon: -54.6096 })
    expect(lerCoordenada('preço -25.51123, -54.60123')).toBeNull()
  })
  it('horário que não entende vira null', () => expect(lerHorarioPt('Consulte a loja')).toBeNull())
})

describe('robots e bloqueio', () => {
  const r = lerRobots('User-agent: *\nDisallow: /admin/\nDisallow: /*?ordem=\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nCrawl-delay: 15\n')
  it('usa o maior intervalo e as proibições gerais', () => { expect(r).toEqual({ esperaS: 15, proibidos: ['/admin/', '/*?ordem='] }); expect(proibido('/admin/x', r.proibidos)).toBe(true); expect(proibido('/busca/?ordem=1', r.proibidos)).toBe(true); expect(proibido('/lojas/', r.proibidos)).toBe(false) })
  it('nunca menos de 10 s', () => expect(lerRobots('').esperaS).toBe(10))
  it('reconhece desafio', () => {
    expect(ehBloqueio(403, 'challenge', '')).toBe(true)
    expect(ehBloqueio(200, null, '<title>Just a moment...</title>')).toBe(true)
    expect(ehBloqueio(200, null, '<title>Lojas</title>')).toBe(false)
  })
})
