import { useMemo, useState } from 'react'
import { ir, irLoja, useDados, useOnline, voltar } from '../estado.tsx'
import { db, gravarKv, type Produto } from '../lib/db.ts'
import { idPerfume, SEM_PRECO } from '../lib/pacote.ts'
import { textoDistancia } from '../lib/geo.ts'
import { doisTotais, formatar } from '../lib/moeda.ts'
import { normalizar, pontuar } from '../lib/texto.ts'
import { economia } from '../lib/viagem.ts'
import { Vazio } from '../ui/Fachada.tsx'
import { originalDe } from '../lib/inspiracao.ts'
import { Icone } from '../ui/Icone.tsx'
import { Etiqueta, Topo } from '../ui/pecas.tsx'
import { CampoValor } from '../ui/viagem.tsx'
import { Retrato } from '../ui/Retrato.tsx'
import { DeQuem, Grupo, Inspiracoes } from '../ui/Inspiracao.tsx'
import { LinhaPreco } from './PaginaLoja.tsx'

export function useMenor() {
  const { precosDoProduto, precosDaLoja, emUsd } = useDados()
  return (id: string) => (precosDoProduto.get(id) ?? []).toSorted((a, b) => emUsd(a) - emUsd(b) || precosDaLoja.get(b.lojaId)!.length - precosDaLoja.get(a.lojaId)!.length)
}

const PRIMEIRAS = ['cp:star', 'cp:amadeus']
const ORDENS = { nome: 'De A a Z', recente: 'Anotados há pouco', barato: 'Mais baratos', economia: 'Maior economia' } as const
type Ordem = keyof typeof ORDENS

/** "R$ 900 a menos que no Brasil (13%)" */
function Vantagem({ brasil, usd }: { brasil: number; usd: number }) {
  const { cotacao } = useDados()
  const e = economia(brasil, usd, cotacao)
  return <span className={e.reais > 0 ? 'aberta' : 'fechada'}>{e.reais === 0 ? 'Mesmo preço do Brasil' : `${formatar(Math.abs(e.reais), 'BRL')} ${e.reais > 0 ? 'a menos' : 'a mais'} que no Brasil (${Math.abs(e.pct)}%)`}</span>
}

export function TelaProdutos() {
  const { produtos, porId, precosDaLoja, precosDoProduto, kv, emUsd, cotacao } = useDados()
  const menor = useMenor()
  const [q, setQ] = useState('')
  const ordem = (kv.get('ordemProdutos') as Ordem | undefined) ?? 'nome'
  const grupos = kv.get('verProdutos') === 'inspiracao' && !q.trim()
  // filtro por loja: as duas primeiras que vou visitar na frente, depois as que têm mais produtos
  const soLojas = ((kv.get('lojasProdutos') as string[] | undefined) ?? []).filter((l) => porId.has(l))
  const temLa = (p: Produto, l: string) => (precosDoProduto.get(p.id) ?? []).some((x) => x.lojaId === l) || Boolean(SEM_PRECO[l]?.includes(idPerfume(p) ?? ''))
  const chips = useMemo(() => [...new Set([...PRIMEIRAS, ...precosDaLoja.keys()])].filter((l) => porId.has(l))
    .map((id) => ({ id, nome: porId.get(id)!.nome, n: produtos.filter((p) => temLa(p, id)).length })).filter((c) => c.n || PRIMEIRAS.includes(c.id))
    .toSorted((a, b) => Number(PRIMEIRAS.includes(b.id)) - Number(PRIMEIRAS.includes(a.id)) || b.n - a.n || a.nome.localeCompare(b.nome)), [produtos, precosDaLoja, porId])
  const alternar = (id: string) => gravarKv('lojasProdutos', soLojas.includes(id) ? soLojas.filter((l) => l !== id) : [...soLojas, id])
  const lista = useMemo(() => {
    const c = produtos.map((p) => [q.trim() ? pontuar(q, p.nome) : 1, p] as const).filter(([n, p]) => n > 0 && (!soLojas.length || soLojas.some((l) => temLa(p, l))))
    const val = new Map(ordem === 'nome' ? [] : produtos.map((p) => {
      const ps = menor(p.id)
      const usd = ps[0] ? emUsd(ps[0]) : Infinity
      return [p.id, ordem === 'recente' ? -Math.max(p.criadoEm, ...ps.map((x) => x.em)) : ordem === 'barato' ? usd : p.brasil && ps[0] ? -economia(p.brasil, usd, cotacao).reais : Infinity] as const
    }))
    const v = (p: Produto) => Math.min(1e15, val.get(p.id) ?? 0)
    return c.toSorted((a, b) => b[0] - a[0] || v(a[1]) - v(b[1]) || a[1].nome.localeCompare(b[1].nome)).map(([, p]) => p)
  }, [q, produtos, ordem, emUsd, cotacao, soLojas.join('|')])
  return (
    <div className="tela aba">
      <header className="topo capa"><h1>Produtos</h1>
        {produtos.length > 0 && <div className="busca solta"><Icone nome="buscar" /><input type="search" value={q} placeholder="Buscar produto" aria-label="Buscar produto" onChange={(e) => setQ(e.target.value)} /></div>}
      </header>
      <div className="rola">
        {produtos.some((p) => originalDe(p)) && !q.trim() && <div className="partes" role="tablist">
          <button role="tab" aria-selected={!grupos} onClick={() => gravarKv('verProdutos', 'todos')}>Todos</button>
          <button role="tab" aria-selected={grupos} onClick={() => gravarKv('verProdutos', 'inspiracao')}>Inspirados em</button>
        </div>}
        {grupos ? <Inspiracoes /> : <>
        {chips.length > 1 && <div className="filtros por-loja" role="group" aria-label="Só o que tem na loja">
          {chips.map((c) => <button key={c.id} aria-pressed={soLojas.includes(c.id)} onClick={() => alternar(c.id)}>{c.nome}<small>{c.n}</small></button>)}
        </div>}
        {soLojas.length > 0 && <div className="so-tem"><strong>{lista.length} {lista.length === 1 ? 'produto' : 'produtos'} {soLojas.length > 1 ? 'nessas lojas' : `na ${porId.get(soLojas[0]!)!.nome}`}</strong><button className="texto" onClick={() => gravarKv('lojasProdutos', [])}>Ver todos</button></div>}
        {produtos.length > 1 && <label className="ordenar"><span>Ordem</span><select value={ordem} onChange={(e) => gravarKv('ordemProdutos', e.target.value)}>{Object.entries(ORDENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
        <ul className="lista">
          {lista.map((p) => {
            const todos = menor(p.id)
            const ps = soLojas.length ? todos.filter((x) => soLojas.includes(x.lojaId)) : todos
            const melhor = soLojas.length && ps[0] && emUsd(todos[0]!) < emUsd(ps[0]) - 0.005 ? todos[0] : undefined
            const falta = soLojas.find((l) => SEM_PRECO[l]?.includes(idPerfume(p) ?? '') && !ps.some((x) => x.lojaId === l))
            const n = new Set(ps.map((x) => x.lojaId)).size
            return (
              <li key={p.id}><button className="linha-simples" onClick={() => ir(`produto/${p.id}`)}>
                <Retrato p={p} />
                <span className="corpo"><strong>{p.nome}</strong><DeQuem p={p} /><span className="sub">{ps[0] ? <><span>{porId.get(ps[0].lojaId)?.nome ?? 'loja não identificada'}</span>{n > 1 && <span>menor de {n} lojas</span>}{soLojas.length > 0 && (melhor ? <span>Mais barato: {formatar(melhor.valor, melhor.moeda)} na {porId.get(melhor.lojaId)?.nome}</span> : <span className="aberta">É o menor preço que eu tenho</span>)}</> : falta ? null : 'Falta anotar o preço'}{falta && <span>{porId.get(falta)!.nome}: tem no site, falta ver o preço</span>}{ps[0] && p.brasil ? <Vantagem brasil={p.brasil} usd={emUsd(ps[0])} /> : null}{ps[0] && p.alvo && emUsd(ps[0]) <= emUsd(p.alvo) + 0.005 && <span className="selo aberta">Dentro do que quero pagar</span>}</span>{ps[0] && <Etiqueta valor={ps[0].valor} moeda={ps[0].moeda} />}</span>
                <Icone nome="avancar" tam={20} />
              </button></li>
            )
          })}
        </ul>
        {!produtos.length && <Vazio cats={['perfumaria', 'eletronicos', 'bebidas']} titulo="Nenhum preço anotado ainda"><p>Viu um preço na vitrine? Anote aqui. Quando anotar o mesmo produto em outra loja, o app mostra onde está mais barato.</p><button className="botao" onClick={() => ir('anotar')}><Icone nome="etiqueta" tam={20} />Anotar o primeiro preço</button></Vazio>}
        {produtos.length > 0 && !lista.length && <p className="vazio">{q.trim() ? `Nenhum produto com “${q}”${soLojas.length ? ' nessas lojas' : ''}.` : 'Nenhum produto anotado nessa loja ainda.'}</p>}
        </>}
      </div>
    </div>
  )
}

export function TelaProduto({ id }: { id: string }) {
  const { produtos, porId, dist, emUsd, cotacao, avisar, precosDoProduto } = useDados()
  const menor = useMenor()
  const online = useOnline()
  const [nome, setNome] = useState<string | null>(null)
  const p = produtos.find((x) => x.id === id)
  if (!p) return <div className="tela"><Topo titulo="Produto" para="produtos" /><p className="vazio">Este produto foi apagado.</p></div>
  const ps = menor(p.id)
  const mudar = (m: Partial<Produto>) => db.produtos.update(p.id, m)

  async function renomear() {
    const novo = nome!.replace(/\s+/g, ' ').trim()
    setNome(null)
    if (!novo || novo === p!.nome) return
    const outro = produtos.find((x) => x.id !== p!.id && normalizar(x.nome) === normalizar(novo))
    if (!outro) return void mudar({ nome: novo })
    // o nome já existe: junta os dois, com volta
    const antes = precosDoProduto.get(p!.id) ?? []
    await db.transaction('rw', db.produtos, db.precos, async () => {
      await db.precos.bulkPut(antes.map((x) => ({ ...x, produtoId: outro.id })))
      await db.produtos.put({ ...outro, naLista: outro.naLista || p!.naLista, links: [...new Set([...outro.links, ...p!.links])] })
      await db.produtos.delete(p!.id)
    })
    avisar('Produtos iguais, juntei os dois', () => db.transaction('rw', db.produtos, db.precos, async () => { await db.produtos.bulkPut([p!, outro]); await db.precos.bulkPut(antes) }))
    ir(`produto/${outro.id}`, true)
  }
  async function apagar() {
    const fotos = (await db.fotos.bulkGet(ps.flatMap((x) => x.fotoId ?? []))).filter((f) => f !== undefined)
    const guardado = p!
    await db.transaction('rw', db.produtos, db.precos, db.fotos, async () => { await db.produtos.delete(guardado.id); await db.precos.bulkDelete(ps.map((x) => x.id)); await db.fotos.bulkDelete(fotos.map((f) => f.id)) })
    avisar('Produto apagado', () => db.transaction('rw', db.produtos, db.precos, db.fotos, async () => { await db.produtos.put(guardado); await db.precos.bulkPut(ps); await db.fotos.bulkPut(fotos) }))
    voltar('produtos')
  }

  return (
    <div className="tela">
      <Topo titulo="Comparar" para="produtos" acao={<button className="so-icone" aria-label="Apagar produto" onClick={apagar}><Icone nome="apagar" /></button>} />
      <div className="rola">
        <section className="painel"><div className="com-retrato"><Retrato p={p} abre />{nome === null
          ? <button className="nome-produto" onClick={() => setNome(p.nome)} aria-label={`Mudar o nome: ${p.nome}`}><h2>{p.nome}</h2><Icone nome="editar" tam={20} /></button>
          : <form className="linha-campo" onSubmit={(e) => { e.preventDefault(); void renomear() }}><input autoFocus value={nome} aria-label="Nome do produto" onChange={(e) => setNome(e.target.value)} /><button className="botao">Salvar</button></form>}</div>
        <div className="na-lista">
          <label className="marca"><input type="checkbox" checked={p.naLista} onChange={(e) => mudar({ naLista: e.target.checked })} /><span>Quero comprar</span></label>
          {p.naLista && <div className="passo"><button aria-label="Diminuir quantidade" disabled={p.qtd <= 1} onClick={() => mudar({ qtd: p.qtd - 1 })}><Icone nome="menos" /></button><output aria-label="Quantidade">{p.qtd}</output><button aria-label="Aumentar quantidade" onClick={() => mudar({ qtd: p.qtd + 1 })}><Icone nome="mais" /></button></div>}
        </div>
        </section>
        <Grupo atual={p} />
        <section className="painel vale">
          <div className="duas">
            <CampoValor rotulo="Preço no Brasil" moedas={['BRL']} valor={p.brasil ? { valor: p.brasil, moeda: 'BRL' } : null} aoSalvar={(v) => mudar({ brasil: v?.valor ?? null })} />
            <CampoValor rotulo="Quero pagar até" valor={p.alvo ?? null} aoSalvar={(v) => mudar({ alvo: v })} />
          </div>
          {ps[0] && p.brasil ? <p><Vantagem brasil={p.brasil} usd={emUsd(ps[0])} /> <span className="fraco">Sem contar imposto.</span></p> : null}
          {ps[0] && p.alvo && <p>{emUsd(ps[0]) <= emUsd(p.alvo) + 0.005 ? <span className="aberta">O menor preço está dentro do que você quer pagar.</span> : <>Falta baixar {formatar(Math.round((emUsd(ps[0]) - emUsd(p.alvo)) * 100) / 100, 'USD')} para chegar no que você quer pagar.</>}</p>}
          {p.naLista && <label className="marca"><input type="checkbox" checked={p.comprado} onChange={(e) => mudar({ comprado: e.target.checked })} /><span>Já comprei</span></label>}
          {p.naLista && p.comprado && <CampoValor rotulo="Quanto paguei em cada" valor={p.pago ?? null} aoSalvar={(v) => mudar({ pago: v })} />}
        </section>
        {ps.length > 0 && <h3>{ps.length === 1 ? 'Um preço anotado' : 'Do mais barato para o mais caro'}</h3>}
        <ul className="lista">
          {ps.map((x) => {
            const l = porId.get(x.lojaId)
            const d = l ? dist(l) : null
            const aMais = emUsd(x) - emUsd(ps[0]!)
            return <LinhaPreco key={x.id} p={x} titulo={l?.nome ?? 'loja não identificada'}
              melhor={ps.length > 1 && x.id === ps[0]!.id}
              sub={<span className="sub">{d !== null && <span className="forte">{textoDistancia(d)}</span>}{aMais > 0.005 && <span>US$ {aMais.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a mais</span>}{p.lojaId === x.lojaId && <span>Vou comprar aqui</span>}</span>}
              acao={<><button className="botao" onClick={() => irLoja(x.lojaId)}><Icone nome="pino" tam={20} />Ver no mapa</button>
                <button className="botao leve" onClick={() => mudar(p.lojaId === x.lojaId ? { lojaId: null } : { lojaId: x.lojaId, naLista: true })}>{p.lojaId === x.lojaId ? 'Desmarcar loja' : 'Comprar aqui'}</button></>} />
          })}
        </ul>
        {!ps.length && <p className="vazio">Falta anotar o preço em alguma loja.</p>}
        <button className={`botao largo${ps.length ? ' leve' : ''}`} onClick={() => ir(`anotar?produto=${encodeURIComponent(p.nome)}`)}><Icone nome="etiqueta" tam={20} />Anotar preço em {ps.length ? 'outra' : 'uma'} loja</button>
        {p.links.map((u) => <p key={u} className="link-guardado"><Icone nome="link" tam={20} />{online ? <a href={u} target="_blank" rel="noreferrer">{u.replace(/^https?:\/\/(www\.)?/, '')}</a> : <span>{u.replace(/^https?:\/\/(www\.)?/, '')} <small className="fraco">abre com internet</small></span>}</p>)}
        {ps[0] && p.qtd > 1 && <p className="fraco">{p.qtd} unidades no menor preço: {doisTotais(emUsd(ps[0]) * p.qtd, cotacao)}.</p>}
      </div>
    </div>
  )
}
