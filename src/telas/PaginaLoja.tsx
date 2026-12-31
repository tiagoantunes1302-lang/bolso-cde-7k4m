import { useEffect, useState } from 'react'
import { ir, useDados, useOnline } from '../estado.tsx'
import { CATEGORIAS } from '../lib/categorias.ts'
import { db, gravarKv, mudarLoja, type Loja, type Preco } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import { agoraEm, NOMES_DIAS, textoDia } from '../lib/horario.ts'
import { formatar } from '../lib/moeda.ts'
import { PAREI, textoLoja } from '../lib/viagem.ts'
import { Retrato } from '../ui/Retrato.tsx'
import { Icone } from '../ui/Icone.tsx'
import { dataCurta, Estado, Etiqueta, Foto, useApagarPreco } from '../ui/pecas.tsx'
import { useCompartilhar } from '../ui/viagem.tsx'

export function CabecaLoja({ loja }: { loja: Loja }) {
  const { dist } = useDados()
  const d = dist(loja)
  return (
    <div className="cabeca-loja">
      <h2>{loja.nome}</h2>
      <p className="sub">
        {loja.id !== PAREI && <Estado loja={loja} />}
        {d !== null && <span className="forte">a {textoDistancia(d)}</span>}
        <span>{loja.id === PAREI ? 'Lugar que eu guardei' : CATEGORIAS[loja.categoria]}</span>
      </p>
    </div>
  )
}

export function AcoesLoja({ loja }: { loja: Loja }) {
  const { avisar } = useDados()
  const zap = loja.whatsapp?.replace(/\D/g, '')
  return (
    <div className="acoes">
      <button className="principal" disabled={loja.lat === null} onClick={() => ir(`ir/${encodeURIComponent(loja.id)}`)}><Icone nome="ir" />Ir até lá</button>
      <button onClick={() => ir(`anotar?loja=${encodeURIComponent(loja.id)}`)}><Icone nome="etiqueta" />Anotar preço</button>
      <button aria-pressed={loja.queroPassar} onClick={async () => { await mudarLoja(loja.id, { queroPassar: !loja.queroPassar, visitada: false }); avisar(loja.queroPassar ? 'Saiu de Quero passar' : 'Marcada em Quero passar') }}>
        <Icone nome="passar" />{loja.queroPassar ? 'Vou passar' : 'Quero passar'}
      </button>
      {zap ? <a href={`https://wa.me/${zap}`} target="_blank" rel="noreferrer"><Icone nome="mensagem" />WhatsApp</a>
        : loja.telefone ? <a href={`tel:${loja.telefone.split(/[;,/]/)[0]!.replace(/[^\d+]/g, '')}`}><Icone nome="telefone" />Ligar</a> : null}
    </div>
  )
}

export function LinhaPreco({ p, titulo, sub, acao, melhor, imagem }: { melhor?: boolean; imagem?: React.ReactNode; p: Preco; titulo: string; sub?: React.ReactNode; acao?: React.ReactNode }) {
  const { emUsd, cotacao } = useDados()
  const apagar = useApagarPreco()
  const [aberto, setAberto] = useState(false)
  const usd = emUsd(p)
  const antes = p.historico[0]
  const mudou = antes ? usd - emUsd(antes) : 0
  return (
    <li className={`linha-preco${melhor ? ' melhor' : ''}`}>
      <button className="cara" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {imagem}<span className="corpo">{melhor && <span className="selo aberta">Mais barato</span>}<strong>{titulo}</strong>{p.variacao && <span className="sub">{p.variacao}</span>}{sub}<span className="sub">{p.origem === 'compras-paraguai' ? 'Compras Paraguai,' : p.origem ? 'Site da loja,' : 'Anotado por mim'} {dataCurta(p.em)}</span>{Math.abs(mudou) >= 0.01 && <span className={`sub ${mudou < 0 ? 'aberta' : 'fechada'}`}>{mudou < 0 ? 'Baixou' : 'Subiu'} {formatar(Math.round(Math.abs(mudou) * 100) / 100, 'USD')}</span>}</span>
        <span className="lado"><Etiqueta valor={p.valor} moeda={p.moeda} /><small>{p.moeda === 'BRL' ? formatar(Math.round(usd * 100) / 100, 'USD') : formatar(usd * cotacao.brl, 'BRL')}</small></span>
      </button>
      {aberto && (
        <div className="dentro">
          {p.obs && <p>{p.obs}</p>}
          {p.fotoId && <Foto id={p.fotoId} alt={`Etiqueta de ${titulo}`} />}
          {p.historico.length > 0 && <p className="fraco">Antes: {p.historico.map((h) => `${formatar(h.valor, h.moeda)} (${dataCurta(h.em)})`).join(', ')}</p>}
          <div className="botoes">
            {acao}
            <button className="botao leve" onClick={() => ir(`anotar?preco=${p.id}`)}><Icone nome="editar" tam={20} />Mudar</button>
            <button className="botao leve perigo" onClick={() => apagar(p)}><Icone nome="apagar" tam={20} />Apagar</button>
          </div>
        </div>
      )}
    </li>
  )
}

export function CorpoLoja({ loja }: { loja: Loja }) {
  const { precosDaLoja, produtos, kv } = useDados()
  const compartilhar = useCompartilhar()
  useEffect(() => {
    if (loja.id === PAREI) return
    const r = (kv.get('recentes') as string[] | undefined) ?? []
    if (r[0] !== loja.id) void gravarKv('recentes', [loja.id, ...r.filter((x) => x !== loja.id)].slice(0, 20))
  }, [loja.id])
  const online = useOnline()
  const [obs, setObs] = useState(loja.obs)
  useEffect(() => setObs(loja.obs), [loja.id])
  useEffect(() => {
    if (obs === loja.obs) return
    const t = setTimeout(() => void mudarLoja(loja.id, { obs }), 400)
    return () => clearTimeout(t)
  }, [obs])
  const nomes = new Map(produtos.map((p) => [p.id, p]))
  const ps = (precosDaLoja.get(loja.id) ?? []).toSorted((a, b) => b.em - a.em)
  const hoje = agoraEm(new Date()).dia
  const ano = loja.registro?.slice(0, 4)
  return (
    <>
      <AcoesLoja loja={loja} />
      {loja.lat === null && (
        <div className="recado"><p>Sem local confirmado.</p><button className="botao" onClick={() => ir(`marcar/${encodeURIComponent(loja.id)}`)}>Marcar no mapa</button></div>
      )}
      {loja.suspeita && <div className="recado"><p>O local informado fica fora de Ciudad del Este. Confira antes de ir.</p></div>}
      <h3>Preços</h3>
      {ps.length ? <ul className="lista">{ps.map((p) => <LinhaPreco key={p.id} p={p} titulo={nomes.get(p.produtoId)?.nome ?? 'Produto'} imagem={<Retrato p={nomes.get(p.produtoId)} />} />)}</ul>
        : <div className="painel convite"><p>Nenhum preço anotado aqui ainda.</p></div>}
      <label className="campo"><span>Observação</span>
        <textarea rows={2} value={obs} placeholder="Ex.: 2º andar, no fundo" onChange={(e) => setObs(e.target.value)} onBlur={() => { if (obs !== loja.obs) void mudarLoja(loja.id, { obs }) }} />
      </label>
      <h3>Sobre a loja</h3>
      <dl className="ficha sobre">
        <div><dt><Icone nome="pino" tam={22} />Endereço</dt><dd>{loja.endereco ?? 'não informado'}</dd></div>
        <div><dt><Icone nome="relogio" tam={22} />Horário</dt><dd>{loja.semana ? <>
          <strong>Hoje: {textoDia(loja.semana[hoje]!)}</strong>
          <details><summary>Ver a semana</summary>{[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d} className="dia"><span>{NOMES_DIAS[d]}</span><span>{textoDia(loja.semana![d]!)}</span></span>)}</details>
        </> : loja.horarioTexto ?? 'não informado'}</dd></div>
        <div><dt><Icone nome="telefone" tam={22} />Telefone</dt><dd>{loja.telefone ?? loja.whatsapp ?? 'não informado'}</dd></div>
        {loja.site && <div><dt><Icone nome="externo" tam={22} />Site</dt><dd><a href={/^https?:/.test(loja.site) ? loja.site : `https://${loja.site}`} target="_blank" rel="noreferrer">{loja.site.replace(/^https?:\/\/(www\.)?/, '')}</a></dd></div>}
        <div><dt><Icone nome="historico" tam={22} />Fonte</dt><dd>
          {loja.minha ? loja.fonteTexto ?? 'Cadastrada por mim' : <>
            {loja.fonte === 'osm' ? 'OpenStreetMap' : loja.fonte === 'compras-paraguai' ? 'Compras Paraguai' : 'OpenStreetMap e Compras Paraguai'}
            {loja.registro && `, registro de ${loja.registro.slice(5, 7)}/${ano}`}
            {ano && Number(ano) <= new Date().getFullYear() - 3 && <span className="fraco"> Dado antigo: a loja pode ter mudado.</span>}
            {loja.foraDaBase && <span className="fraco"> Saiu da lista mais recente. Mantida por causa das suas anotações.</span>}
            {loja.editada && <span className="fraco"> Com correções suas.</span>}
          </>}
        </dd></div>
      </dl>
      <div className="botoes">
        <button className="botao leve" onClick={() => ir(`editar/${encodeURIComponent(loja.id)}`)}><Icone nome="editar" tam={20} />Editar dados</button>
        <button className="botao leve" onClick={() => ir(`marcar/${encodeURIComponent(loja.id)}`)}><Icone nome="pino" tam={20} />{loja.lat === null ? 'Marcar local' : 'Corrigir local'}</button>
        <button className="botao leve" onClick={() => compartilhar(textoLoja(loja))}><Icone nome="compartilhar" tam={20} />Mandar para alguém</button>
        {online && loja.link && !loja.minha && <a className="botao leve" href={loja.link} target="_blank" rel="noreferrer"><Icone nome="externo" tam={20} />Ver na fonte</a>}
      </div>
    </>
  )
}

/** Apaga uma loja que eu cadastrei. Os preços dela vão junto e voltam com "Desfazer". */
export async function apagarMinhaLoja(id: string): Promise<() => Promise<unknown>> {
  const m = await db.minhasLojas.get(id)
  const ps = await db.precos.where('lojaId').equals(id).toArray()
  const fotos = (await db.fotos.bulkGet(ps.flatMap((p) => p.fotoId ?? []))).filter((f) => f !== undefined)
  await db.transaction('rw', db.minhasLojas, db.precos, db.fotos, async () => {
    await db.minhasLojas.delete(id)
    await db.precos.bulkDelete(ps.map((p) => p.id))
    await db.fotos.bulkDelete(fotos.map((f) => f.id))
  })
  return () => db.transaction('rw', db.minhasLojas, db.precos, db.fotos, async () => {
    if (m) await db.minhasLojas.put(m)
    await db.precos.bulkPut(ps)
    await db.fotos.bulkPut(fotos)
  })
}
