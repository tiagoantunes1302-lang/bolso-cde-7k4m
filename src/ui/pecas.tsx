import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { irLoja, useDados, voltar } from '../estado.tsx'
import { CATEGORIAS } from '../lib/categorias.ts'
import { db, type Loja, type Preco } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import { situacao } from '../lib/horario.ts'
import { formatar, type Moeda } from '../lib/moeda.ts'
import { PAREI } from '../lib/viagem.ts'
import { Placa } from './Fachada.tsx'
import { fotoPronta } from './retratos.ts'
import { Icone } from './Icone.tsx'

/** A etiqueta amarela é só para preço. */
export function Etiqueta({ valor, moeda, tam = 'm', colar }: { valor: number; moeda: Moeda; tam?: 'm' | 'g'; colar?: boolean }) {
  const [simbolo, numero] = formatar(valor, moeda).split(' ')
  return <span className={`etiqueta ${tam}${colar ? ' colar' : ''}`}><small>{simbolo}</small> {numero}</span>
}

export function dataCurta(ms: number): string {
  const d = new Date(ms)
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5)
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

export function Topo({ titulo, acao, para = '' }: { titulo: string; acao?: ReactNode; para?: string }) {
  return (
    <header className="topo">
      <button className="so-icone" aria-label="Voltar" onClick={() => voltar(para)}><Icone nome="voltar" /></button>
      <h1>{titulo}</h1>
      {acao}
    </header>
  )
}

export function Estado({ loja }: { loja: Loja }) {
  const s = situacao(loja.semana)
  return <span className={`selo ${s.aberta === null ? 'semhora' : s.breve ? 'breve' : s.aberta ? 'aberta' : 'fechada'}`}>{s.texto}</span>
}

/** O que marca a loja nas listas: a foto do meu produto mais barato nela ou, sem foto, a fachadinha. */
export function MarcaLoja({ loja, produtoId }: { loja: Loja; produtoId?: string }) {
  const { produtos, precosDaLoja, emUsd } = useDados()
  const x = (precosDaLoja.get(loja.id) ?? []).filter((q) => !produtoId || q.produtoId === produtoId).toSorted((a, b) => emUsd(a) - emUsd(b))[0]
  const p = x && produtos.find((q) => q.id === x.produtoId)
  const foto = p && fotoPronta(p)
  return foto ? <img className={`retrato da-loja${loja.queroPassar ? ' passar' : ''}`} src={foto} alt="" /> : <Placa cat={loja.categoria} passar={loja.queroPassar} />
}

export function LinhaLoja({ loja, extra, produtoId, fachada, aoTocar }: { loja: Loja; produtoId?: string; fachada?: boolean; extra?: ReactNode; aoTocar?: () => void }) {
  const { dist, precosDaLoja } = useDados()
  const d = dist(loja)
  const n = new Set((precosDaLoja.get(loja.id) ?? []).map((p) => p.produtoId)).size
  return (
    <li>
      <button className="linha-loja" onClick={aoTocar ?? (() => irLoja(loja.id))}>
        {fachada ? <Placa cat={loja.categoria} passar={loja.queroPassar} /> : <MarcaLoja loja={loja} produtoId={produtoId} />}
        <span className="corpo">
          <strong>{loja.nome}{loja.favorita && <span className="fav"><Icone nome="estrela" tam={16} /><span className="escondido">favorita</span></span>}</strong>
          <span className="sub">
            {loja.lat === null ? 'Sem local confirmado' : loja.semana ? <Estado loja={loja} /> : loja.id === PAREI ? 'Lugar que eu guardei' : CATEGORIAS[loja.categoria]}
            {n > 0 && <span>{n === 1 ? '1 preço meu' : `${n} preços meus`}</span>}
          </span>
        </span>
        {d !== null && <span className="dist">{textoDistancia(d)}</span>}
        {extra && <span className="extras">{extra}</span>}
      </button>
    </li>
  )
}

export function Foto({ id, alt }: { id: string; alt: string }) {
  const [url, setUrl] = useState<string>()
  const [grande, setGrande] = useState(false)
  useEffect(() => {
    let u: string | undefined
    let vivo = true
    void db.fotos.get(id).then((f) => { if (f && vivo) setUrl((u = URL.createObjectURL(f.blob))) })
    return () => { vivo = false; if (u) URL.revokeObjectURL(u) }
  }, [id])
  if (!url) return null
  return (
    <button className={grande ? 'foto grande' : 'foto'} onClick={() => setGrande(!grande)} aria-label={grande ? 'Fechar foto' : `Ver foto: ${alt}`}>
      <img src={url} alt={alt} />
    </button>
  )
}

/** Apaga um preço com a foto dele e oferece desfazer. */
export function useApagarPreco() {
  const { avisar } = useDados()
  return async (p: Preco) => {
    const foto = p.fotoId ? await db.fotos.get(p.fotoId) : undefined
    await db.transaction('rw', db.precos, db.fotos, async () => { await db.precos.delete(p.id); if (p.fotoId) await db.fotos.delete(p.fotoId) })
    avisar('Preço apagado', () => db.transaction('rw', db.precos, db.fotos, async () => { await db.precos.put(p); if (foto) await db.fotos.put(foto) }))
  }
}

export type Nivel = 'baixo' | 'meio' | 'alto'
/** Painel que sobe e desce com o dedo. */
export function Folha({ nivel, setNivel, cabeca, children, alturas, rotulo, chave, toldo }: {
  toldo?: ReactNode;   chave: string;
  nivel: Nivel; setNivel: (n: Nivel) => void; cabeca: ReactNode; children: ReactNode; alturas: Record<Nivel, number>; rotulo: string
}) {
  const [arrasto, setArrasto] = useState<number | null>(null)
  const inicio = useRef<{ y: number; h: number; t: number; mexeu: boolean } | null>(null)
  const h = arrasto ?? alturas[nivel]
  const soltar = (y: number) => {
    const i = inicio.current
    inicio.current = null
    if (!i?.mexeu) return
    const v = (i.y - y) / Math.max(1, performance.now() - i.t) // para cima é positivo
    const ordem: Nivel[] = ['baixo', 'meio', 'alto']
    const alvo = Math.abs(v) > 0.5
      ? ordem[Math.min(2, Math.max(0, ordem.indexOf(nivel) + (v > 0 ? 1 : -1)))]!
      : ordem.toSorted((a, b) => Math.abs(alturas[a] - h) - Math.abs(alturas[b] - h))[0]!
    setArrasto(null)
    setNivel(alvo)
  }
  return (
    <section className={`folha${arrasto !== null ? ' arrastando' : ''}`} style={{ height: h } as CSSProperties} aria-label={rotulo} data-nivel={nivel}>
      {toldo}
      <div
        className="pega"
        onPointerDown={(e) => { inicio.current = { y: e.clientY, h: alturas[nivel], t: performance.now(), mexeu: false } }}
        onPointerMove={(e) => {
          const i = inicio.current
          if (!i || (!i.mexeu && Math.abs(e.clientY - i.y) < 8)) return
          if (!i.mexeu) { i.mexeu = true; e.currentTarget.setPointerCapture(e.pointerId) }
          setArrasto(Math.max(alturas.baixo, Math.min(alturas.alto, i.h + i.y - e.clientY)))
        }}
        onPointerUp={(e) => soltar(e.clientY)}
        onPointerCancel={() => { inicio.current = null; setArrasto(null) }}
      >
        <button className="alca" aria-label={nivel === 'alto' ? 'Recolher painel' : 'Abrir painel'} onClick={() => { if (arrasto === null) setNivel(nivel === 'baixo' ? 'meio' : nivel === 'meio' ? 'alto' : 'baixo') }}><i /></button>
        {cabeca}
      </div>
      <div className="rolagem" key={chave}>{children}</div>
    </section>
  )
}
