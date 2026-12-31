import { useState } from 'react'
import { ir, irLoja, useDados } from '../estado.tsx'
import type { Produto } from '../lib/db.ts'
import { idLojaDe, inspiracao, ordem, originalDe, ORIGINAIS, PREFIXO } from '../lib/inspiracao.ts'
import { Icone } from './Icone.tsx'
import { Etiqueta } from './pecas.tsx'
import { Retrato } from './Retrato.tsx'

const FOTOS = import.meta.glob<string>('../perfumes/original/*.webp', { eager: true, query: '?url', import: 'default' })
const foto = (id: string) => FOTOS[`../perfumes/original/${id}.webp`]

/** Linha pequena para a lista: foto e nome do original. */
export function DeQuem({ p }: { p: Produto }) {
  const i = inspiracao(p)
  if (!i) return null
  return <span className="sub de-quem"><img className="retrato mini" src={foto(i.de)} alt="" /><span>{PREFIXO[i.certeza]} <b>{ORIGINAIS[i.de]!.nome}</b></span></span>
}

/** O original ao lado dos meus que se inspiram nele, para pegar juntos na loja. */
export function Grupo({ de, atual }: { de?: string; atual?: Produto }) {
  const { produtos, precosDoProduto, precosDaLoja, porId, emUsd } = useDados()
  const [grande, setGrande] = useState(false)
  const id = de ?? (atual && originalDe(atual))
  const o = id && ORIGINAIS[id]
  if (!id || !o) return null
  const meus = produtos.filter((p) => originalDe(p) === id).toSorted((a, b) => Number(b.id === atual?.id) - Number(a.id === atual?.id) || ordem(a) - ordem(b))
  const nossa = inspiracao(atual ?? meus[0]!)!
  const onde = o.onde && porId.get(idLojaDe(o.onde[0]))
  // lojas em que dá para sentir pelo menos dois deles
  const nas = new Map<string, string[]>()
  if (onde) nas.set(onde.id, ['o original'])
  for (const p of meus) for (const l of new Set((precosDoProduto.get(p.id) ?? []).map((x) => x.lojaId))) nas.set(l, [...(nas.get(l) ?? []), inspiracao(p)!.curto])
  const juntos = [...nas].filter(([l, x]) => x.length > 1 && porId.has(l)).toSorted((a, b) => b[1].length - a[1].length || (precosDaLoja.get(b[0])?.length ?? 0) - (precosDaLoja.get(a[0])?.length ?? 0)).slice(0, 2)
  return (
    <section className="painel grupo">
      <h3>{PREFIXO[nossa.certeza]} {o.nome}</h3>
      <div className="pares">
        <button className="par original" onClick={() => setGrande(true)} aria-label={`Ver foto: ${o.nome}`}>
          <img src={foto(id)} alt="" /><small>Original</small><strong>{o.nome}</strong><span className="sub">{o.marca}</span>
          {o.onde && onde && <><Etiqueta valor={o.onde[1]} moeda="USD" /><span className="sub">{onde.nome}, em 31/12</span></>}
        </button>
        {meus.map((p) => {
          const x = (precosDoProduto.get(p.id) ?? []).toSorted((a, b) => emUsd(a) - emUsd(b) || (precosDaLoja.get(b.lojaId)?.length ?? 0) - (precosDaLoja.get(a.lojaId)?.length ?? 0))[0]
          return <button key={p.id} className="par" disabled={p.id === atual?.id} onClick={() => ir(`produto/${p.id}`)}>
            <Retrato p={p} /><small>{p.id === atual?.id ? 'Este' : 'Da minha lista'}</small><strong>{inspiracao(p)!.curto}</strong><span className="sub">{inspiracao(p)!.nota}</span>
            {x && <><Etiqueta valor={x.valor} moeda={x.moeda} /><span className="sub">{porId.get(x.lojaId)?.nome}</span></>}
          </button>
        })}
      </div>
      {o.resumo && meus.length > 1 && <p>{o.resumo}</p>}
      {juntos.map(([l, x]) => <button key={l} className="linha-simples juntos" onClick={() => irLoja(l)}><Icone nome="pino" /><span className="corpo"><strong>Compare na {porId.get(l)!.nome}</strong><span className="sub">Lá tem {x.slice(0, -1).join(', ')} e {x.at(-1)}</span></span><Icone nome="avancar" tam={20} /></button>)}
      {grande && <button className="foto grande" aria-label="Fechar foto" onClick={() => setGrande(false)}><img src={foto(id)} alt={o.nome} /></button>}
    </section>
  )
}

export function Inspiracoes() {
  const { produtos } = useDados()
  const quantos = (id: string) => produtos.filter((p) => originalDe(p) === id).length
  const ids = Object.keys(ORIGINAIS).filter((id) => quantos(id) > 0).toSorted((a, b) => quantos(b) - quantos(a))
  return <>
    <p className="fraco explica">Pegue o original e os seus juntos na loja e compare. A comparação vem de quem usa, não das marcas.</p>
    {ids.map((id) => <Grupo key={id} de={id} />)}
  </>
}
