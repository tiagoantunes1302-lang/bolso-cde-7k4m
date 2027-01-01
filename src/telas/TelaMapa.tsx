import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ir, irLoja, porDistancia, useDados, useOnline, voltar, type Rota } from '../estado.tsx'
import { CATEGORIAS, type Categoria } from '../lib/categorias.ts'
import { maisBaratos } from '../lib/barato.ts'
import { gravarKv, mudarLoja, type Loja } from '../lib/db.ts'
import { distanciaM, nomeDirecao, rumo, textoDistancia } from '../lib/geo.ts'
import { situacao } from '../lib/horario.ts'
import { pontuar } from '../lib/texto.ts'
import Mapa, { type Comandos } from '../mapa/Mapa.tsx'
import { COR, CURTO } from '../ui/cores.ts'
import { Retrato } from '../ui/Retrato.tsx'
import { fotoPronta } from '../ui/retratos.ts'
import { Toldo } from '../ui/Fachada.tsx'
import { Icone, IconeCategoria } from '../ui/Icone.tsx'
import { Etiqueta, Folha, LinhaLoja, type Nivel } from '../ui/pecas.tsx'
import { CabecaLoja, CorpoLoja } from './PaginaLoja.tsx'

const altura = () => window.innerHeight

export function TelaMapa({ rota, visivel }: { rota: Rota; visivel: boolean }) {
  const { lojas, porId, produtos, precosDaLoja, precosDoProduto, emUsd, kv, gps, referencia, porPerto, avisar } = useDados()
  const [busca, setBusca] = useState('')
  const q = useDeferredValue(busca.trim())
  const [abertas, setAbertas] = useState(false)
  const [passar, setPassar] = useState(false)
  const [meus, setMeus] = useState(false)
  const [barato, setBarato] = useState(false)
  const [fav, setFav] = useState(false)
  const [vistas, setVistas] = useState(false)
  const [cat, setCat] = useState<Categoria | ''>('')
  const [seguindo, setSeguindo] = useState(true)
  const [quantas, setQuantas] = useState(30)
  const comandos = useRef<Comandos | null>(null)
  const [H, setH] = useState(altura)
  useEffect(() => { const f = () => setH(altura()); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  // de minuto em minuto, para "aberta agora" não envelhecer
  const [minuto, setMinuto] = useState(0)
  useEffect(() => { const t = setInterval(() => setMinuto((n) => n + 1), 60_000); return () => clearInterval(t) }, [])

  // guarda a última tela de mapa, para o mapa não mudar enquanto outra aba está aberta
  const ultima = useRef(rota)
  if (visivel) ultima.current = rota
  const r = ultima.current
  const loja = ['loja', 'ir', 'marcar'].includes(r.nome) ? (porId.get(r.id) ?? null) : null
  const indo = r.nome === 'ir' ? loja : null
  const marcando = r.nome === 'marcar'
  const [nivel, setNivel] = useState<Nivel>('meio')
  useEffect(() => { if (visivel) setNivel(rota.nome === 'ir' || (rota.nome === 'mapa' && !busca) ? 'baixo' : 'meio') }, [rota.nome, rota.id, visivel])
  useEffect(() => { if (q) setNivel((n) => (n === 'baixo' ? 'meio' : n)); setQuantas(30) }, [q])
  useEffect(() => { if (indo) setSeguindo(false) }, [indo?.id])
  const alturas = { baixo: indo ? 108 : loja ? 128 : 116, meio: Math.round(H * 0.45), alto: H - 64 - 12 }

  const recentes = useMemo(() => (kv.get('recentes') as string[] | undefined) ?? [], [kv])
  const baratos = useMemo(() => maisBaratos(produtos, precosDoProduto, emUsd), [produtos, precosDoProduto, emUsd])
  const achados = useMemo(() => {
    const nota = new Map<string, number>()
    const porque = new Map<string, string[]>()
    if (q) {
      for (const l of lojas) {
        const n = Math.max(pontuar(q, l.nome), pontuar(q, CATEGORIAS[l.categoria]) * 0.6)
        if (n) nota.set(l.id, n)
      }
      for (const p of produtos) {
        const n = pontuar(q, p.nome)
        if (n) for (const x of precosDoProduto.get(p.id) ?? []) { nota.set(x.lojaId, Math.max(nota.get(x.lojaId) ?? 0, n + 5)); porque.set(x.lojaId, [...(porque.get(x.lojaId) ?? []), p.id]) }
      }
    }
    if (barato) for (const [l, ids] of baratos) {
      const nomeBate = q && pontuar(q, porId.get(l)?.nome ?? '')
      const v = q && !nomeBate ? ids.filter((id) => porque.get(l)?.includes(id)) : ids
      if (v.length) porque.set(l, v)
      else porque.delete(l)
    }
    const agora = new Date()
    const rec = new Set(recentes)
    const f = lojas.filter((l) => (!q || nota.has(l.id)) && (!abertas || situacao(l.semana, agora).aberta) && (!passar || l.queroPassar) && (!meus || precosDaLoja.has(l.id)) && (!barato || (baratos.has(l.id) && porque.has(l.id))) && (!cat || l.categoria === cat) && (!fav || l.favorita) && (!vistas || rec.has(l.id)))
    return { f, nota, porque }
  }, [q, lojas, produtos, precosDoProduto, precosDaLoja, abertas, passar, meus, barato, baratos, cat, minuto, fav, vistas, recentes])

  const ordenadas = useMemo(() => {
    const d = porDistancia(achados.f, referencia)
    if (vistas && !q) return d.toSorted((a, b) => recentes.indexOf(a.id) - recentes.indexOf(b.id))
    if (barato) return d.toSorted((a, b) => (achados.porque.get(b.id)?.length ?? 0) - (achados.porque.get(a.id)?.length ?? 0))
    // nome certo primeiro; entre parecidas, a mais perto
    return q ? d.toSorted((a, b) => Math.floor(achados.nota.get(b.id)! / 15) - Math.floor(achados.nota.get(a.id)! / 15)) : d
  }, [achados, referencia, q, barato, vistas, recentes])

  // buscou: traz as melhores respostas para a parte do mapa que a folha não cobre
  useEffect(() => {
    if ((!q && !barato) || r.nome !== 'mapa') return
    const alvo = ordenadas.slice(0, barato ? undefined : 5).flatMap((l) => (l.lat !== null && l.lon !== null ? [{ lat: l.lat, lon: l.lon }] : []))
    if (!alvo.length) return
    const t = setTimeout(() => { setSeguindo(false); comandos.current?.enquadrar(alvo) }, 350)
    return () => clearTimeout(t)
  }, [q, barato, r.nome])

  // cada produto com a loja mais barata; no empate, na frente a loja que resolve mais produtos
  const porProduto = barato && r.nome === 'mapa' && kv.get('verBarato') !== 'loja'
  const ondeIr = !porProduto ? [] : produtos.map((p) => ({ p, ls: ordenadas.filter((l) => achados.porque.get(l.id)?.includes(p.id)) })).filter((x) => x.ls.length).toSorted((a, b) => a.p.nome.localeCompare(b.p.nome))
  const menorDe = (l: Loja) => Math.min(...(precosDaLoja.get(l.id) ?? []).map(emUsd))
  const doPonto = r.nome === 'ponto' ? porDistancia(r.id.split('|').flatMap((i) => porId.get(i) ?? []), referencia).toSorted((a, b) => (menorDe(a) === menorDe(b) ? 0 : menorDe(a) - menorDe(b))) : null
  const filtrado = Boolean(q || abertas || passar || meus || barato || cat || fav || vistas)
  const comHorario = useMemo(() => lojas.filter((l) => l.semana).length, [lojas])
  const naTela = useMemo(() => {
    const extra = loja && !achados.f.includes(loja) ? [...achados.f, loja] : achados.f
    return extra
  }, [achados.f, loja])

  const doId = (id: string) => produtos.find((p) => p.id === id)
  const linha = (l: Loja) => {
    // na lista de um cartão com várias lojas, os meus produtos de cada uma, do mais barato ao mais caro
    const doCartao = doPonto && [...new Set((precosDaLoja.get(l.id) ?? []).toSorted((a, b) => emUsd(a) - emUsd(b)).map((x) => x.produtoId))]
    const motivos = achados.porque.get(l.id) ?? (doCartao?.length ? doCartao : undefined)
    const comFotos = barato || Boolean(doPonto)
    const cabem = barato ? 99 : 3
    return (
      <LinhaLoja key={l.id} loja={l} produtoId={motivos?.[0]} fachada={comFotos} extra={motivos && <>{motivos.slice(0, cabem).map((id) => {
        const p = precosDaLoja.get(l.id)!.filter((x) => x.produtoId === id).toSorted((a, b) => emUsd(a) - emUsd(b))[0]!
        const o = doId(id)
        const foto = comFotos && o && fotoPronta(o)
        return <span key={id} className="motivo">{foto && <img className="retrato mini" src={foto} alt="" />}<span className="nome">{o?.nome}</span> <Etiqueta valor={p.valor} moeda={p.moeda} /></span>
      })}{motivos.length > cabem && <span className="sub">e mais {motivos.length - cabem} {motivos.length - cabem === 1 ? 'produto' : 'produtos'} aqui</span>}</>} />
    )
  }

  const centralizar = () => {
    gps.ligar()
    if (gps.longe) return avisar('Você está longe de Ciudad del Este. O mapa continua na cidade.')
    setSeguindo(true)
    comandos.current?.centralizar()
  }
  const confirmarPonto = async () => {
    const c = comandos.current!.centro()
    const antes = { lat: loja!.lat, lon: loja!.lon }
    await mudarLoja(loja!.id, { lat: +c.lat.toFixed(6), lon: +c.lon.toFixed(6) })
    avisar('Local salvo', () => mudarLoja(loja!.id, antes))
    ir(`loja/${encodeURIComponent(loja!.id)}`, true)
  }

  return (
    <div className="tela-mapa" hidden={!visivel} style={{ '--folha': `${marcando ? 0 : alturas[nivel === 'alto' ? 'meio' : nivel]}px` } as React.CSSProperties}>
      <Mapa lojas={naTela} escolhida={loja?.id ?? null} destino={indo} seguindo={seguindo && !marcando} aoSoltar={() => setSeguindo(false)} marcando={marcando} achados={achados.porque} folga={marcando ? 0 : alturas[nivel === 'alto' ? 'meio' : nivel]} comandos={comandos} />

      {marcando && loja ? (
        <>
          <div className="alvo"><Icone nome="pino" tam={44} /></div>
          <div className="barra-topo solida"><button className="so-icone" aria-label="Cancelar" onClick={() => voltar()}><Icone nome="fechar" /></button><p>Arraste o mapa até <strong>{loja.nome}</strong> ficar na ponta do pino.</p></div>
          <div className="confirma"><button className="botao" onClick={confirmarPonto}>Salvar este local</button></div>
        </>
      ) : indo ? <Indo loja={indo} /> : (
        <div className="barra-topo">
          <div className="busca">
            <Icone nome="buscar" />
            <input type="search" enterKeyHint="search" value={busca} placeholder="Loja, categoria ou produto" aria-label="Buscar loja, categoria ou produto" onChange={(e) => { setBusca(e.target.value); if (r.nome !== 'mapa') ir('', true) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
            {busca && <button className="so-icone" aria-label="Limpar busca" onClick={() => setBusca('')}><Icone nome="fechar" /></button>}
            <button className="so-icone" aria-label="Ajustes" onClick={() => ir('ajustes')}><Icone nome="ajustes" /></button>
          </div>
          {!loja && <><div className="filtros" role="group" aria-label="Filtros">
            <button aria-pressed={barato} onClick={() => { setBarato(!barato); if (!barato) setNivel('meio') }}><Icone nome="etiqueta" tam={20} />Mais barato</button>
            <button aria-pressed={abertas} onClick={() => { setAbertas(!abertas); if (!abertas) avisar(`Só ${comHorario} lojas informam horário. As outras ficam escondidas neste filtro.`) }}><Icone nome="relogio" tam={20} />Abertas agora</button>
            <button aria-pressed={passar} onClick={() => setPassar(!passar)}><Icone nome="passar" tam={20} />Quero passar</button>
            <button aria-pressed={meus} onClick={() => setMeus(!meus)}><Icone nome="lista" tam={20} />Com meus produtos</button>
            <button aria-pressed={fav} onClick={() => setFav(!fav)}><Icone nome="estrela" tam={20} />Favoritas</button>
            <button aria-pressed={vistas} onClick={() => setVistas(!vistas)}><Icone nome="historico" tam={20} />Vistas há pouco</button>
          </div>
          <div className="filtros tipos" role="group" aria-label="Tipo de loja">
            {(Object.keys(CATEGORIAS) as Categoria[]).toSorted((a, b) => Number(b === cat) - Number(a === cat)).map((k) => (
              <button key={k} aria-pressed={cat === k} style={{ '--c': COR[k] } as React.CSSProperties} onClick={(e) => { setCat(cat === k ? '' : k); e.currentTarget.parentElement!.scrollTo({ left: 0 }) }}><IconeCategoria cat={k} tam={20} />{CURTO[k]}</button>
            ))}
          </div></>}
          <RecadoGps />
        </div>
      )}

      {!marcando && (
        <>
          <button className={`mira${seguindo && porPerto ? ' ligada' : ''}`} aria-label="Centralizar em mim" onClick={centralizar}><Icone nome="mira" /></button>
          <span className="credito">© OpenStreetMap</span>
          <Folha toldo={loja ? <Toldo cat={loja.categoria} n={15} /> : undefined} chave={r.id} nivel={nivel} setNivel={setNivel} alturas={alturas} rotulo={loja ? loja.nome : 'Lojas'} cabeca={
            loja ? <div className="com-fechar"><CabecaLoja loja={loja} /><button className="so-icone favoritar" aria-pressed={loja.favorita} aria-label="Favorita" onClick={() => mudarLoja(loja.id, { favorita: !loja.favorita })}><Icone nome="estrela" /></button><button className="so-icone" aria-label="Fechar loja" onClick={() => voltar()}><Icone nome="fechar" /></button></div>
            : doPonto ? <div className="com-fechar"><div className="cabeca-loja"><h2>{doPonto.length} lojas neste ponto</h2></div><button className="so-icone" aria-label="Fechar lista" onClick={() => voltar()}><Icone nome="fechar" /></button></div>
            : <div className="cabeca-loja"><h2>{porProduto && ondeIr.length ? 'Onde comprar mais barato' : filtrado ? `${ordenadas.length} ${ordenadas.length === 1 ? 'loja' : 'lojas'}${barato ? ' com o menor preço' : ''}` : porPerto ? 'Mais perto de você' : 'Perto do centro do mapa'}</h2></div>
          }>
            {loja ? <CorpoLoja loja={loja} /> : (
              <>
                {barato && !doPonto && ordenadas.length > 0 && <div className="partes" role="tablist">
                  <button role="tab" aria-selected={porProduto} onClick={() => gravarKv('verBarato', 'produto')}>Por produto</button>
                  <button role="tab" aria-selected={!porProduto} onClick={() => gravarKv('verBarato', 'loja')}>Por loja</button>
                </div>}
                {porProduto ? <ul className="lista onde-ir">{ondeIr.map(({ p, ls }) => {
                  const l = ls[0]!
                  const preco = (precosDoProduto.get(p.id) ?? []).filter((x) => x.lojaId === l.id).toSorted((a, b) => emUsd(a) - emUsd(b))[0]!
                  return <li key={p.id}>
                    <button className="linha-simples" onClick={() => irLoja(l.id)}>
                      <Retrato p={p} />
                      <span className="corpo"><span>{p.nome}</span><strong>{l.nome}</strong><span className="sub">{l.endereco ?? (l.lat === null ? 'Endereço não informado' : 'Toque para ver no mapa')}</span><Etiqueta valor={preco.valor} moeda={preco.moeda} /></span>
                      <Icone nome="avancar" tam={20} />
                    </button>
                    {ls.length > 1 && <p className="empate">Mesmo preço: {ls.slice(1).map((o) => <button key={o.id} className="texto" onClick={() => irLoja(o.id)}>{o.nome}</button>)}</p>}
                  </li>
                })}</ul> : <ul className="lista">{(doPonto ?? ordenadas).slice(0, doPonto ? undefined : quantas).map(linha)}</ul>}
                {!doPonto && !porProduto && ordenadas.length > quantas && <button className="botao leve largo" onClick={() => setQuantas(quantas + 50)}>Mostrar mais lojas</button>}
                {!doPonto && !ordenadas.length && <div className="vazio"><p>{q ? `Não achei “${q}” nas lojas nem nos seus produtos.` : barato && !baratos.size ? 'Anote o preço de um produto para ver onde ele é mais barato.' : fav ? 'Nenhuma favorita aqui. Abra uma loja e toque na estrela.' : 'Nenhuma loja com esses filtros.'}</p></div>}
                {!doPonto && <button className="botao leve largo" onClick={() => ir('editar/nova')}><Icone nome="mais" tam={20} />Cadastrar loja que falta</button>}
              </>
            )}
          </Folha>
        </>
      )}
    </div>
  )
}

function RecadoGps() {
  const { gps } = useDados()
  const { situacao: s, pos, longe } = gps
  const txt =
    s === 'negado' ? 'Local bloqueado. Libere a localização deste app nos ajustes do celular.'
    : s === 'falhou' ? 'O celular não conseguiu achar sua posição.'
    : s === 'demorando' && !pos ? 'O GPS está demorando. Perto de uma janela ou na rua ele pega melhor.'
    : s === 'procurando' && !pos ? 'Procurando sua posição…'
    : longe ? `Você está longe de Ciudad del Este (${textoDistancia(distanciaM(pos!, { lat: -25.5101, lon: -54.6093 }))} do centro).`
    : pos && pos.precisao > 60 ? `Sinal fraco: posição com erro de até ${textoDistancia(pos.precisao)}.` : null
  if (!txt) return null
  return <div className="recado-gps" role="status">{txt}{['negado', 'falhou', 'demorando'].includes(s) && <button onClick={gps.ligar}>Tentar de novo</button>}</div>
}

function Indo({ loja }: { loja: Loja }) {
  const { gps } = useDados()
  const online = useOnline()
  const p = gps.pos
  const alvo = { lat: loja.lat!, lon: loja.lon! }
  const d = p ? distanciaM(p, alvo) : null
  const g = p ? rumo(p, alvo) : null
  return (
    <div className="indo">
      <button className="so-icone" aria-label="Parar" onClick={() => voltar(`loja/${encodeURIComponent(loja.id)}`)}><Icone nome="fechar" /></button>
      {d !== null && g !== null ? (
        <>
          <span className="seta" style={{ transform: `rotate(${g - (gps.rumo ?? 0)}deg)` }}><Icone nome="cima" tam={40} /></span>
          <div className="corpo">
            <strong className="metros">{textoDistancia(d)}</strong>
            <span>{d < Math.max(20, Math.min(p!.precisao, 60)) ? 'Você chegou perto. Procure a fachada.' : `${gps.rumo === null ? 'para o' : 'siga a seta,'} ${nomeDirecao(g)}`}</span>
          </div>
        </>
      ) : <div className="corpo"><strong>Sem a sua posição</strong><button className="texto" onClick={gps.ligar}>Ligar localização</button></div>}
      <p className="nota">Linha reta, não é rota.{p ? ` Precisão de ${textoDistancia(p.precisao)}.` : ''}
        {online && <a href={`https://www.google.com/maps/dir/?api=1&destination=${loja.lat},${loja.lon}&travelmode=walking`} target="_blank" rel="noreferrer">Abrir no Google Maps</a>}
      </p>
    </div>
  )
}
export { irLoja }
