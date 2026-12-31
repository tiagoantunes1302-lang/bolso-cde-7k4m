import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ir, irLoja, porDistancia, useDados } from '../estado.tsx'
import { acharOuCriarProduto, db, gravarKv, mudarLoja, type Loja, type Pendente, type Produto } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import { linhasDe, reconhecer } from '../lib/links.ts'
import { doisTotais, formatar } from '../lib/moeda.ts'
import { normalizar, novoId, pontuar } from '../lib/texto.ts'
import { imposto, lojaUnica, roteiro, tamanhoCaminho, textoLista } from '../lib/viagem.ts'
import { Placa, Vazio } from '../ui/Fachada.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Estado, Etiqueta } from '../ui/pecas.tsx'
import { Retrato } from '../ui/Retrato.tsx'
import { useCompartilhar, useConta } from '../ui/viagem.tsx'

/** Lojas com esse nome. Só nome igual ou que começa igual; o resto não é palpite que se faça. */
export function lojasComNome(nome: string, lojas: Loja[]): Loja[] {
  const n = normalizar(nome)
  if (n.length < 3) return []
  const colado = n.replaceAll(' ', '')
  return lojas.filter((l) => normalizar(l.nome).replaceAll(' ', '') === colado || (pontuar(n, l.nome) >= 90 && n.length >= 5))
}

export function TelaLista({ compartilhado }: { compartilhado: string | null }) {
  const d = useDados()
  const { lojas, avisar } = d
  const [txt, setTxt] = useState('')
  const [parte, setParte] = useState<'produtos' | 'lojas'>('produtos')
  const [ocupado, setOcupado] = useState(false)
  const pendentes = useLiveQuery(() => db.pendentes.orderBy('em').toArray(), []) ?? []
  const feito = useRef(false)

  async function receber(entrada: string) {
    const linhas = linhasDe(entrada)
    if (!linhas.length || ocupado) return
    setOcupado(true)
    try {
      let ultimo: { p: Produto; url: string } | null = null
      let produtos = 0
      let duvidas = 0
      for (const linha of linhas) {
        const r = reconhecer(linha)
        if (!r) continue
        if (r.tipo === 'loja' || (r.tipo === 'texto' && lojasComNome(r.nome, lojas).length)) {
          await db.pendentes.put({ id: novoId(), texto: linha, url: r.tipo === 'loja' ? r.url : null, nome: r.nome, tipo: r.tipo, em: Date.now() + duvidas++ })
          continue
        }
        const url = r.tipo === 'texto' ? null : r.url
        if (!r.nome) { ir(`anotar?link=${encodeURIComponent(url!)}`); return }
        const p = await acharOuCriarProduto(r.nome, { naLista: true, comprado: false, links: url ? [url] : [] })
        produtos++
        if (url) ultimo = { p, url }
      }
      setTxt('')
      if (duvidas) avisar(duvidas === 1 ? 'Escolha o que fazer com a loja' : `Escolha o que fazer com ${duvidas} lojas`)
      else if (linhas.length === 1 && ultimo) { avisar('Link guardado na sua lista'); ir(`anotar?produto=${encodeURIComponent(ultimo.p.nome)}&link=${encodeURIComponent(ultimo.url)}`); return }
      else avisar(produtos === 1 ? 'Guardado na sua lista' : `${produtos} produtos guardados`)
      if (produtos) setParte('produtos')
    } catch (e) {
      avisar(`Não salvou: ${(e as Error).message}`)
    } finally { setOcupado(false) }
  }
  useEffect(() => { if (compartilhado && !feito.current) { feito.current = true; void receber(compartilhado) } }, [compartilhado])

  async function colar() {
    try {
      const t = (await navigator.clipboard.readText()).trim()
      if (!t) return avisar('Não tem nada copiado.')
      await receber(t)
    } catch { avisar('O celular não deixou colar. Segure o dedo no campo e toque em Colar.') }
  }

  return (
    <div className="tela aba">
      <header className="topo capa"><h1>Minha lista</h1>
        <form className="entrada" onSubmit={(e) => { e.preventDefault(); void receber(txt) }}>
          <textarea aria-label="Cole um link ou digite um produto ou uma loja" placeholder="Cole um link ou digite o nome" value={txt} rows={Math.min(6, Math.max(1, txt.split('\n').length))} onChange={(e) => setTxt(e.target.value)} />
          <div className="botoes">
            <button className="botao" disabled={!txt.trim() || ocupado}>Pôr na lista</button>
            <button type="button" className="botao leve" onClick={colar}><Icone nome="colar" tam={20} />Colar link</button>
          </div>
        </form>
      </header>
      <div className="rola">
        {pendentes.length > 0 && <section className="duvidas"><h3>Precisa da sua escolha</h3>{pendentes.map((p) => <Escolha key={p.id} p={p} />)}</section>}
        <div className="partes" role="tablist">
          {(['produtos', 'lojas'] as const).map((x) => <button key={x} role="tab" aria-selected={parte === x} onClick={() => setParte(x)}>{x === 'produtos' ? `Produtos (${d.produtos.filter((p) => p.naLista).length})` : `Lojas (${lojas.filter((l) => l.queroPassar).length})`}</button>)}
        </div>
        {parte === 'produtos' ? <ParteProdutos /> : <ParteLojas />}
      </div>
    </div>
  )
}

function Escolha({ p }: { p: Pendente }) {
  const { lojas, referencia, dist, avisar } = useDados()
  const [todas, setTodas] = useState(false)
  const achadas = useMemo(() => porDistancia(lojasComNome(p.nome, lojas), referencia), [p.nome, lojas, referencia])
  const tirar = () => db.pendentes.delete(p.id)
  return (
    <div className="escolha-item">
      <p><strong>{p.nome}</strong>{p.tipo === 'loja' && !achadas.length && <span className="fraco"> Loja não identificada na lista de Ciudad del Este.</span>}</p>
      <ul className="lista">
        {achadas.slice(0, todas ? undefined : 3).map((l) => (
          <li key={l.id}><button className="linha-simples" onClick={async () => { await mudarLoja(l.id, { queroPassar: true, visitada: false, ...(p.url && l.minha ? { link: p.url } : {}) }); await tirar(); avisar(`${l.nome} está em Quero passar`) }}>
            <Icone nome="passar" /><span className="corpo"><strong>Quero passar em {l.nome}</strong><span className="sub">{l.endereco ?? 'endereço não informado'}</span></span>{dist(l) !== null && <span className="dist">{textoDistancia(dist(l)!)}</span>}
          </button></li>
        ))}
        {!todas && achadas.length > 3 && <li><button className="linha-simples" onClick={() => setTodas(true)}>Ver mais {achadas.length - 3}</button></li>}
        {p.tipo === 'texto' && <li><button className="linha-simples" onClick={async () => { await acharOuCriarProduto(p.nome, { naLista: true }); await tirar(); avisar('Guardado na sua lista') }}><Icone nome="etiqueta" /><span className="corpo"><strong>É um produto</strong></span></button></li>}
        {p.tipo === 'loja' && <li><button className="linha-simples" onClick={async () => { await tirar(); ir(`editar/nova?passar=1&nome=${encodeURIComponent(p.nome)}&link=${encodeURIComponent(p.url ?? '')}`) }}><Icone nome="mais" /><span className="corpo"><strong>Cadastrar esta loja</strong><span className="sub">Você marca o local no mapa</span></span></button></li>}
        <li><button className="linha-simples" onClick={async () => { await tirar(); avisar('Tirado da lista', () => db.pendentes.put(p)) }}><Icone nome="fechar" /><span className="corpo">Deixar para lá</span></button></li>
      </ul>
    </div>
  )
}

function ParteProdutos() {
  const { porId, precosDoProduto, emUsd, cotacao, kv, avisar } = useDados()
  const { itens, precoDe, conta } = useConta()
  const compartilhar = useCompartilhar()
  const [editaCota, setEditaCota] = useState(false)
  const cotaUm = (kv.get('cota') as number | undefined) ?? 500
  const pessoas = (kv.get('pessoas') as number | undefined) ?? 1
  if (!itens.length) return <Vazio cats={['eletronicos', 'shopping', 'perfumaria']} titulo="O que você quer comprar?"><p>Digite o nome ou cole o link no campo azul aí em cima. Depois é só anotar o preço em cada loja.</p></Vazio>
  const { total, semPreco, porLoja } = conta
  const cota = cotaUm * pessoas
  const passou = total > cota
  const taxa = imposto(conta.unidades, cotaUm, pessoas)
  const faltam = itens.filter((p) => !p.comprado)
  const unica = lojaUnica(faltam, precosDoProduto, emUsd)
  const us = (n: number) => formatar(Math.round(n * 100) / 100, 'USD')
  return (
    <>
      <section className="painel total">
        <p className="fraco">Total da lista</p>
        <p className="grande">{us(total)} <span>{formatar(total * cotacao.brl, 'BRL')}</span></p>
        {semPreco > 0 && <p className="fraco">{semPreco === 1 ? '1 produto ainda sem preço' : `${semPreco} produtos ainda sem preço`} fora da conta.</p>}
        {conta.gasto > 0 && <p>Já comprei {us(conta.gasto)}, falta {us(conta.falta)}.</p>}
        {conta.comBrasil > 0 && <p className={conta.economia >= 0 ? 'aberta' : 'fechada'}>{formatar(Math.abs(conta.economia), 'BRL')} {conta.economia >= 0 ? 'a menos' : 'a mais'} que no Brasil, em {conta.comBrasil === 1 ? '1 produto' : `${conta.comBrasil} produtos`}.</p>}
        <div className={`cota${passou ? ' passou' : ''}`}>
          <p>{passou ? `Passou ${us(total - cota)} da cota de ` : 'Cota de isenção: '}
            {editaCota ? <input inputMode="numeric" autoFocus aria-label="Cota em dólares" defaultValue={cotaUm} onBlur={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); if (n > 0) void gravarKv('cota', n); setEditaCota(false) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
              : <button className="texto" onClick={() => setEditaCota(true)}>{formatar(cotaUm, 'USD')}</button>}{pessoas > 1 && ` por pessoa, ${formatar(cota, 'USD')} ao todo`}</p>
          <div className="barra" role="progressbar" aria-label="Uso da cota" aria-valuemin={0} aria-valuemax={cota} aria-valuenow={Math.round(Math.min(total, cota))}><i style={{ width: `${Math.min(100, (total / cota) * 100)}%` }} /></div>
          <div className="na-lista"><span>Pessoas viajando</span><div className="passo"><button aria-label="Menos pessoas" disabled={pessoas <= 1} onClick={() => gravarKv('pessoas', pessoas - 1)}><Icone nome="menos" /></button><output aria-label="Pessoas">{pessoas}</output><button aria-label="Mais pessoas" onClick={() => gravarKv('pessoas', pessoas + 1)}><Icone nome="mais" /></button></div></div>
          {taxa > 0 && <p><strong>Imposto estimado: {us(taxa)}</strong> ou {formatar(taxa * cotacao.brl, 'BRL')}. É metade do que passa da cota.</p>}
          <p className="fraco">Estimativa para entrada por terra. A cota é de cada pessoa e um produto não se divide entre duas. Também há limite de quantidade. Confira a regra na Receita Federal.</p>
        </div>
        <button className="botao leve largo" onClick={() => compartilhar(textoLista(itens, precoDe, porId, conta, cotacao))}><Icone nome="compartilhar" tam={20} />Mandar a lista para alguém</button>
      </section>
      <ul className="lista">
        {itens.map((p) => {
          const x = precoDe(p)
          const n = precosDoProduto.get(p.id)?.length ?? 0
          return (
            <li key={p.id} className={`item${p.comprado ? ' comprado' : ''}`}>
              <label className="caixa"><input type="checkbox" checked={p.comprado} aria-label={`Comprei ${p.nome}`} onChange={(e) => db.produtos.update(p.id, { comprado: e.target.checked })} /></label>
              <button className="linha-simples" onClick={() => ir(`produto/${p.id}`)}>
                <Retrato p={p} />
                <span className="corpo"><strong>{p.nome}</strong><span className="sub">
                  {p.qtd > 1 && <span className="forte">{p.qtd} unidades</span>}
                  {x ? <span>{porId.get(x.lojaId)?.nome ?? 'loja não identificada'}</span> : <span>Salvo, falta o preço</span>}
                  {n > 1 && !p.lojaId && <span>menor de {n} preços</span>}
                </span>{(p.comprado && p.pago) ? <Etiqueta valor={p.pago.valor} moeda={p.pago.moeda} /> : x && <Etiqueta valor={x.valor} moeda={x.moeda} />}</span>
              </button>
              <button className="so-icone" aria-label={`Tirar ${p.nome} da lista`} onClick={async () => { await db.produtos.update(p.id, { naLista: false }); avisar('Tirado da lista', () => db.produtos.update(p.id, { naLista: true })) }}><Icone nome="fechar" tam={20} /></button>
            </li>
          )
        })}
      </ul>
      {porLoja.size > 1 && <><h3>Quanto em cada loja</h3><dl className="ficha">{[...porLoja].toSorted((a, b) => b[1] - a[1]).map(([id, v]) => <div key={id}><dt>{porId.get(id)?.nome ?? 'loja não identificada'}</dt><dd>{doisTotais(v, cotacao)}</dd></div>)}</dl></>}
      {unica && faltam.length > 1 && <><h3>Tudo numa loja só</h3><button className="painel linha-simples" onClick={() => irLoja(unica.lojaId)}><span className="corpo"><strong>{porId.get(unica.lojaId)?.nome ?? 'loja não identificada'}</strong><span className="sub">Tem preço de {unica.quantos} dos {faltam.length} que faltam: {doisTotais(unica.usd, cotacao)}</span></span><Icone nome="avancar" /></button></>}
    </>
  )
}

function ParteLojas() {
  const { lojas, precosDaLoja, produtos, referencia, porPerto, dist, kv, avisar } = useDados()
  const minhaOrdem = kv.get('ordemLojas') === 'minha'
  const marcadas = lojas.filter((l) => l.queroPassar)
  const lista = (minhaOrdem ? marcadas.toSorted((a, b) => a.ordem - b.ordem) : porDistancia(marcadas, referencia)).toSorted((a, b) => Number(a.visitada) - Number(b.visitada))
  const nomes = new Map(produtos.map((p) => [p.id, p]))
  async function mover(i: number, passo: number) {
    const nova = [...lista]
    const [x] = nova.splice(i, 1)
    nova.splice(i + passo, 0, x!)
    await db.transaction('rw', db.minhasLojas, db.kv, async () => {
      for (const [k, l] of nova.entries()) await mudarLoja(l.id, { ordem: k })
      await gravarKv('ordemLojas', 'minha')
    })
  }
  const falta = lista.filter((l) => !l.visitada)
  const comLugar = falta.filter((l) => l.lat !== null)
  const anda = tamanhoCaminho(falta, porPerto ? referencia : null)
  async function montar() {
    const antes = { ordem: kv.get('ordemLojas') ?? 'perto', lojas: marcadas.map((l) => [l.id, l.ordem] as const) }
    const nova = [...roteiro(falta, referencia), ...lista.filter((l) => l.visitada)]
    await db.transaction('rw', db.minhasLojas, db.kv, async () => {
      for (const [k, l] of nova.entries()) await mudarLoja(l.id, { ordem: k })
      await gravarKv('ordemLojas', 'minha')
    })
    avisar('Roteiro montado', () => db.transaction('rw', db.minhasLojas, db.kv, async () => { for (const [id, ordem] of antes.lojas) await mudarLoja(id, { ordem }); await gravarKv('ordemLojas', antes.ordem) }))
  }
  if (!marcadas.length) return <Vazio cats={['shopping', 'roupas', 'casa']} titulo="Em quais lojas quer passar?"><p>Digite o nome da loja aí em cima, ou abra a loja no mapa e toque em “Quero passar”.</p></Vazio>
  return (
    <>
      <div className="ordem"><span>{minhaOrdem ? 'Na minha ordem' : porPerto ? 'Da mais perto para a mais longe' : 'Pela distância do centro do mapa'}</span>
        {minhaOrdem && <button className="texto" onClick={() => gravarKv('ordemLojas', 'perto')}>Ordenar por distância</button>}</div>
      {comLugar.length > 1 && <div className="painel caminho"><p>{minhaOrdem ? 'Nesta ordem' : 'Indo nesta ordem'}, são uns <strong>{textoDistancia(anda)}</strong> em linha reta.</p>{comLugar.length > 2 && <button className="botao" onClick={montar}><Icone nome="caminho" tam={20} />Montar o melhor caminho</button>}</div>}
      <ol className="lista">
        {lista.map((l, i) => {
          const aqui = (precosDaLoja.get(l.id) ?? []).toSorted((a, b) => Number(nomes.get(b.produtoId)?.naLista) - Number(nomes.get(a.produtoId)?.naLista))
          return (
            <li key={l.id} className={`parada${l.visitada ? ' comprado' : ''}`}>
              <label className="caixa"><input type="checkbox" checked={l.visitada} aria-label={`Já passei em ${l.nome}`} onChange={(e) => mudarLoja(l.id, { visitada: e.target.checked })} /></label>
              <button className="linha-simples" onClick={() => irLoja(l.id)}>
                <Placa cat={l.categoria} passar />
                <span className="corpo"><strong>{l.nome}</strong><span className="sub">{dist(l) !== null && <span className="forte">{textoDistancia(dist(l)!)}</span>}{l.lat === null ? <span>Sem local confirmado</span> : <Estado loja={l} />}</span>
                  {aqui.slice(0, 4).map((x) => <span className="motivo" key={x.id}>{nomes.get(x.produtoId)?.nome} <Etiqueta valor={x.valor} moeda={x.moeda} /></span>)}
                </span>
              </button>
              <div className="mexer">
                <button className="so-icone" aria-label={`Subir ${l.nome}`} disabled={i === 0} onClick={() => mover(i, -1)}><Icone nome="cima" tam={20} /></button>
                <button className="so-icone" aria-label={`Descer ${l.nome}`} disabled={i === lista.length - 1} onClick={() => mover(i, 1)}><Icone nome="baixo" tam={20} /></button>
                <button className="so-icone" aria-label={`Tirar ${l.nome}`} onClick={async () => { await mudarLoja(l.id, { queroPassar: false }); avisar('Saiu de Quero passar', () => mudarLoja(l.id, { queroPassar: true })) }}><Icone nome="fechar" tam={20} /></button>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
