import { useEffect, useMemo, useRef, useState } from 'react'
import { ir, porDistancia, useDados, voltar, type Rota } from '../estado.tsx'
import { db, gravarKv, lerKv, salvarPreco, type Loja } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import { comprimirFoto } from '../lib/foto.ts'
import { converter, formatar, lerPreco, MOEDAS, SIMBOLO, type Moeda } from '../lib/moeda.ts'
import { normalizar, pontuar } from '../lib/texto.ts'
import { PAREI } from '../lib/viagem.ts'
import { Placa, Toldo } from '../ui/Fachada.tsx'
import { Icone } from '../ui/Icone.tsx'
import { Etiqueta } from '../ui/pecas.tsx'

interface Rascunho { precoId: string | null; lojaId: string | null; produto: string; preco: string; moeda: Moeda; variacao: string; obs: string; foto: Blob | null; link: string | null }
const LIMPO: Rascunho = { precoId: null, lojaId: null, produto: '', preco: '', moeda: 'USD', variacao: '', obs: '', foto: null, link: null }
const temAlgo = (r: Rascunho) => Boolean(r.produto || r.preco || r.foto || r.obs || r.variacao)

export function Anotar({ rota }: { rota: Rota }) {
  const d = useDados()
  const { porId, produtos, precos, lojas, referencia, porPerto, cotacao, dist } = d
  const [r, setR] = useState<Rascunho | null>(null)
  const [recuperado, setRecuperado] = useState(false)
  const [mais, setMais] = useState(false)
  const [escolhendo, setEscolhendo] = useState(false)
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState<{ loja: Loja; produto: string; valor: number; moeda: Moeda } | null>(null)
  const campoProduto = useRef<HTMLInputElement>(null)
  const campoPreco = useRef<HTMLInputElement>(null)
  const [foco, setFoco] = useState(false)
  const chave = rota.p.toString()

  const perto = useMemo(() => porDistancia(lojas.filter((l) => l.lat !== null && l.id !== PAREI), referencia), [lojas, referencia])
  const [sugerida, setSugerida] = useState(false)

  async function comecar(ignorarRascunho = false) {
    const moeda = await lerKv<Moeda>('moeda', 'USD')
    const guardado = ignorarRascunho ? null : await lerKv<Rascunho | null>('rascunho', null)
    const precoId = rota.p.get('preco')
    // colou um link ou escolheu um produto agora: vale mais que um rascunho de outro produto
    const pedido = rota.p.get('produto')
    const outro = pedido ? normalizar(guardado?.produto ?? '') !== normalizar(pedido) : Boolean(rota.p.get('link') && guardado?.link !== rota.p.get('link'))
    if (guardado && temAlgo(guardado) && !outro && (!precoId || guardado.precoId === precoId)) {
      setR(guardado); setRecuperado(true); setMais(Boolean(guardado.foto || guardado.obs || guardado.variacao)); return
    }
    const antigo = precoId ? await db.precos.get(precoId) : undefined
    if (antigo) {
      const foto = antigo.fotoId ? ((await db.fotos.get(antigo.fotoId))?.blob ?? null) : null
      setR({ precoId: antigo.id, lojaId: antigo.lojaId, produto: produtos.find((p) => p.id === antigo.produtoId)?.nome ?? '', preco: String(antigo.valor).replace('.', ','), moeda: antigo.moeda, variacao: antigo.variacao, obs: antigo.obs, foto, link: null })
      setMais(Boolean(foto || antigo.obs || antigo.variacao))
      return
    }
    const pedida = rota.p.get('loja')
    const lojaId = pedida ?? (porPerto ? (perto[0]?.id ?? null) : null)
    setSugerida(!pedida && lojaId !== null)
    setRecuperado(false)
    setMais(false)
    setR({ ...LIMPO, moeda, lojaId, produto: rota.p.get('produto') ?? '', link: rota.p.get('link') })
  }
  useEffect(() => { salvando.current = false; setSalvo(null); void comecar() }, [chave])
  useEffect(() => { if (r && !salvo) (r.produto ? campoPreco : campoProduto).current?.focus() }, [r === null, salvo === null])

  // rascunho: grava a cada mudança e também quando o app vai para o fundo
  const atual = useRef<Rascunho | null>(null)
  const salvando = useRef(false) // já virou preço: não pode voltar como rascunho
  atual.current = salvo ? null : r
  useEffect(() => {
    const guardar = () => { if (atual.current && !salvando.current) void gravarKv('rascunho', temAlgo(atual.current) ? atual.current : null) }
    const t = setTimeout(guardar, 150)
    document.addEventListener('visibilitychange', guardar)
    return () => { clearTimeout(t); guardar(); document.removeEventListener('visibilitychange', guardar) }
  }, [r])

  const sugestoes = useMemo(() => {
    if (!r?.produto.trim() || !foco) return []
    const q = normalizar(r.produto)
    return produtos.map((p) => [pontuar(q, p.nome), p] as const).filter(([n, p]) => n > 0 && normalizar(p.nome) !== q).toSorted((a, b) => b[0] - a[0]).slice(0, 3).map(([, p]) => p)
  }, [r?.produto, produtos, foco])

  if (!r) return <div className="tela" />
  const muda = (m: Partial<Rascunho>) => { setR({ ...r, ...m }); setErro('') }
  const loja = r.lojaId ? porId.get(r.lojaId) : undefined
  const valor = r.preco.trim() ? lerPreco(r.preco, r.moeda) : null
  const outras = MOEDAS.filter((m) => m !== r.moeda)

  async function salvar() {
    if (!r) return
    if (!loja) return setErro('Escolha a loja.')
    if (!r.produto.trim()) { campoProduto.current?.focus(); return setErro('Diga qual é o produto.') }
    if (valor === null) { campoPreco.current?.focus(); return setErro(r.preco.trim() ? 'Não entendi esse preço. Exemplo: 1.299,90' : 'Digite o preço.') }
    salvando.current = true
    try {
      await salvarPreco({ precoId: r.precoId, produto: r.produto, lojaId: loja.id, valor, moeda: r.moeda, variacao: r.variacao, obs: r.obs, foto: r.foto, link: r.link })
      await gravarKv('moeda', r.moeda)
      await gravarKv('rascunho', null)
      if (r.precoId) { d.avisar('Preço atualizado'); return voltar('produtos') }
      setSalvo({ loja, produto: r.produto.trim(), valor, moeda: r.moeda })
    } catch (e) {
      salvando.current = false
      setErro((e as Error).name === 'QuotaExceededError' ? 'O celular está sem espaço. Libere espaço e toque em Salvar de novo.' : `Não salvou: ${(e as Error).message}`)
    }
  }

  if (salvo)
    return (
      <div className="tela salvo" role="status">
        <div className="fachada"><Toldo cat={salvo.loja.categoria} n={11} /><strong>{salvo.loja.nome}</strong><Etiqueta valor={salvo.valor} moeda={salvo.moeda} tam="g" colar /></div>
        <h1>Preço anotado</h1>
        <p>{salvo.produto}</p>
        <div className="pilha">
          <button className="botao" onClick={() => { salvando.current = false; setSalvo(null); setRecuperado(false); setMais(false); setSugerida(false); setR({ ...LIMPO, moeda: salvo.moeda, lojaId: salvo.loja.id }) }}><Icone nome="mais" tam={20} />Adicionar outro nesta loja</button>
          <button className="botao leve" onClick={() => voltar()}>Pronto</button>
        </div>
      </div>
    )

  if (escolhendo) return <EscolherLoja perto={perto} aoFechar={() => setEscolhendo(false)} aoEscolher={(l) => { muda({ lojaId: l.id }); setSugerida(false); setEscolhendo(false) }} />

  return (
    <form className="tela anotar" onSubmit={(e) => { e.preventDefault(); void salvar() }} noValidate>
      <header className="topo">
        <button type="button" className="so-icone" aria-label="Fechar" onClick={() => voltar()}><Icone nome="fechar" /></button>
        <h1>{r.precoId ? 'Mudar preço' : 'Anotar preço'}</h1>
        <button className="botao" type="submit">Salvar</button>
      </header>
      <div className="rola">
        {recuperado && <p className="faixa">Continuando de onde você parou. <button type="button" onClick={async () => { await gravarKv('rascunho', null); void comecar(true) }}>Começar outro</button></p>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="campo"><span id="r-loja">Loja{sugerida && loja ? ', a mais perto de você' : ''}</span>
          <button type="button" className="escolha" aria-labelledby="r-loja v-loja" onClick={() => setEscolhendo(true)}>
            {loja && <Placa cat={loja.categoria} />}
            <strong id="v-loja">{loja?.nome ?? 'Escolher loja'}</strong>
            {loja && dist(loja) !== null && <span className="dist">{textoDistancia(dist(loja)!)}</span>}
            <span className="trocar">{loja ? 'Trocar' : 'Escolher'}</span>
          </button>
        </div>
        <label className="campo"><span>Produto</span>
          <input ref={campoProduto} value={r.produto} autoComplete="off" autoCapitalize="sentences" enterKeyHint="next" onFocus={() => setFoco(true)} onBlur={() => setTimeout(() => setFoco(false), 150)}
            onChange={(e) => muda({ produto: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); campoPreco.current?.focus() } }} />
        </label>
        {sugestoes.length > 0 && <div className="sugestoes">{sugestoes.map((p) => <button type="button" key={p.id} onPointerDown={(e) => e.preventDefault()} onClick={() => { muda({ produto: p.nome }); campoPreco.current?.focus() }}>{p.nome}</button>)}</div>}
        <div className="campo"><label htmlFor="preco">Preço</label>
          <div className="preco">
            <div className="moedas" role="radiogroup" aria-label="Moeda">{MOEDAS.map((m) => <button type="button" key={m} role="radio" aria-checked={r.moeda === m} onPointerDown={(e) => e.preventDefault()} onClick={() => muda({ moeda: m })}>{SIMBOLO[m]}</button>)}</div>
            <input id="preco" ref={campoPreco} inputMode="decimal" autoComplete="off" value={r.preco} placeholder="0" onChange={(e) => muda({ preco: e.target.value })} />
          </div>
          <p className="converte" aria-live="polite">{valor !== null ? outras.map((m) => formatar(converter(valor, r.moeda, m, cotacao), m)).join(' ou ') : r.preco ? 'Não entendi esse preço' : `Dólar a ${formatar(cotacao.brl, 'BRL')}`}</p>
        </div>
        {!mais ? <button type="button" className="botao leve largo" onClick={() => setMais(true)}><Icone nome="camera" tam={20} />Foto, variação ou observação</button> : (
          <>
            <CampoFoto foto={r.foto} aoMudar={(foto) => muda({ foto })} aoErrar={setErro} />
            <label className="campo"><span>Variação</span><input value={r.variacao} placeholder="Cor, memória, tamanho" onChange={(e) => muda({ variacao: e.target.value })} /></label>
            <label className="campo"><span>Observação</span><input value={r.obs} onChange={(e) => muda({ obs: e.target.value })} /></label>
          </>
        )}
        {precos.length === 0 && !mais && <p className="fraco dica">Fica guardado só neste celular.</p>}
      </div>
    </form>
  )
}

function CampoFoto({ foto, aoMudar, aoErrar }: { foto: Blob | null; aoMudar: (b: Blob | null) => void; aoErrar: (t: string) => void }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!foto) return setUrl(undefined)
    const u = URL.createObjectURL(foto)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [foto])
  return (
    <div className="campo-foto">
      {url && <img src={url} alt="Foto da etiqueta" />}
      <label className="botao leve"><Icone nome="camera" tam={20} />{foto ? 'Trocar foto' : 'Foto da etiqueta'}
        <input type="file" accept="image/*" capture="environment" className="escondido" onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) try { aoMudar(await comprimirFoto(f)) } catch { aoErrar('Não consegui ler essa foto. Tente outra.') }
        }} />
      </label>
      {foto && <button type="button" className="botao leve perigo" onClick={() => aoMudar(null)}>Tirar</button>}
    </div>
  )
}

export function EscolherLoja({ perto, aoEscolher, aoFechar }: { perto: Loja[]; aoEscolher: (l: Loja) => void; aoFechar: () => void }) {
  const { lojas, dist } = useDados()
  const [q, setQ] = useState('')
  const lista = useMemo(() => {
    if (!q.trim()) return perto.slice(0, 25)
    const ordem = new Map(perto.map((l, i) => [l.id, i]))
    return lojas.filter((l) => l.id !== PAREI).map((l) => [pontuar(q, l.nome), l] as const).filter(([n]) => n > 0)
      .toSorted((a, b) => Math.floor(b[0] / 15) - Math.floor(a[0] / 15) || (ordem.get(a[1].id) ?? 9e9) - (ordem.get(b[1].id) ?? 9e9)).slice(0, 40).map(([, l]) => l)
  }, [q, perto, lojas])
  return (
    <div className="tela">
      <header className="topo busca-topo"><button type="button" className="so-icone" aria-label="Voltar" onClick={aoFechar}><Icone nome="voltar" /></button>
        <input type="search" autoFocus value={q} placeholder="Nome da loja" aria-label="Nome da loja" onChange={(e) => setQ(e.target.value)} /></header>
      <div className="rola">
        <ul className="lista">{lista.map((l) => <li key={l.id}><button type="button" className="linha-simples" onClick={() => aoEscolher(l)}><Placa cat={l.categoria} /><span className="corpo"><strong>{l.nome}</strong>{l.endereco && <span className="sub">{l.endereco}</span>}</span>{dist(l) !== null && <span className="dist">{textoDistancia(dist(l)!)}</span>}</button></li>)}</ul>
        {!lista.length && <p className="vazio">Não achei essa loja.</p>}
        <button type="button" className="botao leve largo" onClick={() => ir(`editar/nova?nome=${encodeURIComponent(q.trim())}&anotar=1`)}><Icone nome="mais" tam={20} />Cadastrar {q.trim() ? `“${q.trim()}”` : 'loja que falta'}</button>
      </div>
    </div>
  )
}
