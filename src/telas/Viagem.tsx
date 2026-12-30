import { useState } from 'react'
import { ir, useDados } from '../estado.tsx'
import { db, gravarKv, mudarLoja } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import { converter, formatar, lerPreco, MOEDAS, SIMBOLO, type Moeda } from '../lib/moeda.ts'
import { novoId } from '../lib/texto.ts'
import { CONFERIR, FRASES, PAREI, type Dinheiro, type ItemConferir } from '../lib/viagem.ts'
import { Icone } from '../ui/Icone.tsx'
import { CampoValor, useConta, useFazerBackup, useSemBackup } from '../ui/viagem.tsx'
import { apagarMinhaLoja } from './PaginaLoja.tsx'

export function TelaViagem() {
  const semBackup = useSemBackup()
  const fazerBackup = useFazerBackup()
  return (
    <div className="tela aba">
      <header className="topo capa"><h1>Viagem</h1><Conversor /></header>
      <div className="rola">
        {semBackup >= 5 && <div className="recado lembrete"><p><strong>{semBackup} preços sem cópia de segurança.</strong> Se o app for apagado, eles somem.</p><button className="botao" onClick={fazerBackup}><Icone nome="baixar" tam={20} />Fazer cópia agora</button></div>}
        <Bolso />
        <Parei />
        <Conferir />
        <h3>Frases em espanhol</h3>
        <Frases />
        <button className="botao leve largo" onClick={() => ir('ajustes')}><Icone nome="ajustes" tam={20} />Cotação, cópia de segurança e ajustes</button>
      </div>
    </div>
  )
}

function Conversor() {
  const { cotacao, kv } = useDados()
  const [txt, setTxt] = useState('')
  const [moeda, setMoeda] = useState<Moeda>('USD')
  const taxa = kv.get('taxaCartao') as number | undefined
  const [taxaTxt, setTaxaTxt] = useState(taxa === undefined ? '' : String(taxa).replace('.', ','))
  const v = txt.trim() ? lerPreco(txt, moeda) : null
  return (
    <div className="conversor">
      <div className="preco">
        <div className="moedas" role="radiogroup" aria-label="Moeda para converter">{MOEDAS.map((m) => <button type="button" key={m} role="radio" aria-checked={moeda === m} onClick={() => setMoeda(m)}>{SIMBOLO[m]}</button>)}</div>
        <input inputMode="decimal" autoComplete="off" aria-label="Valor para converter" placeholder="Converter" value={txt} onChange={(e) => setTxt(e.target.value)} />
      </div>
      <div className="convertido" aria-live="polite">
        {txt.trim() && v === null ? <p>Não entendi esse valor.</p> : MOEDAS.filter((m) => m !== moeda).map((m) => <p key={m}><strong>{formatar(converter(v ?? (moeda === 'PYG' ? 100000 : 1), moeda, m, cotacao), m)}</strong>{v === null && <span> por {formatar(moeda === 'PYG' ? 100000 : 1, moeda)}</span>}</p>)}
      </div>
      <label className="taxa"><span>Taxa do cartão</span><input inputMode="decimal" value={taxaTxt} placeholder="0" onChange={(e) => {
        setTaxaTxt(e.target.value)
        const n = Number(e.target.value.trim().replace(',', '.'))
        if (e.target.value.trim() === '') void db.kv.delete('taxaCartao')
        else if (n >= 0 && n <= 50) void gravarKv('taxaCartao', n)
      }} /><span>%{v !== null && taxa ? <> no cartão: <strong>{formatar(converter(v, moeda, 'BRL', cotacao) * (1 + taxa / 100), 'BRL')}</strong></> : ' some o IOF e o que o banco cobra'}</span></label>
    </div>
  )
}

function Bolso() {
  const { kv, cotacao, emUsd } = useDados()
  const { conta } = useConta()
  const orc = (kv.get('orcamento') as Dinheiro | undefined) ?? null
  const sobra = orc ? emUsd(orc) - conta.gasto : 0
  const par = (usd: number) => `${formatar(Math.round(usd * 100) / 100, 'USD')} ou ${formatar(usd * cotacao.brl, 'BRL')}`
  return (
    <>
      <h3>Meu dinheiro</h3>
      <section className="painel">
        <CampoValor rotulo="Quanto vou levar" valor={orc} aoSalvar={(v) => (v ? gravarKv('orcamento', v) : db.kv.delete('orcamento'))} />
        <dl className="ficha solta">
          <div><dt>Já gastei</dt><dd>{par(conta.gasto)}</dd></div>
          {orc && <div><dt>{sobra < 0 ? 'Passei' : 'Sobra'}</dt><dd className={sobra < 0 ? 'fechada' : 'aberta'}>{par(Math.abs(sobra))}</dd></div>}
          <div><dt>Falta comprar</dt><dd>{par(conta.falta)}</dd></div>
          {orc && conta.falta > sobra && <div><dt>Vai faltar</dt><dd className="fechada">{par(conta.falta - sobra)}</dd></div>}
        </dl>
        <p className="fraco">Conta o que você marca como comprado na Minha lista.</p>
      </section>
    </>
  )
}

function Parei() {
  const { porId, gps, dist, avisar } = useDados()
  const l = porId.get(PAREI)
  const longe = !gps.pos || gps.longe
  async function guardar() {
    const antes = await db.minhasLojas.get(PAREI)
    const aqui = longe ? null : { lat: +gps.pos!.lat.toFixed(6), lon: +gps.pos!.lon.toFixed(6) }
    await mudarLoja(PAREI, { minha: true, nome: 'Onde parei', categoria: 'outras', ...(aqui ?? { lat: antes?.lat ?? null, lon: antes?.lon ?? null }) })
    if (!aqui) return ir(`marcar/${encodeURIComponent(PAREI)}`)
    avisar(`Lugar guardado, com erro de até ${textoDistancia(gps.pos!.precisao)}`, () => (antes ? db.minhasLojas.put(antes) : db.minhasLojas.delete(PAREI)))
  }
  const temLugar = l && l.lat !== null
  return (
    <>
      <h3>Onde parei</h3>
      <section className="painel">
        <p>{temLugar ? <>Lugar guardado{dist(l) !== null && <>, a <strong>{textoDistancia(dist(l)!)}</strong> de você</>}.</> : 'Guarde onde deixou o carro, o ônibus ou o hotel para achar o caminho de volta.'}</p>
        <div className="botoes">
          {temLugar && <button className="botao" onClick={() => ir(`ir/${encodeURIComponent(PAREI)}`)}><Icone nome="ir" tam={20} />Voltar para lá</button>}
          <button className={`botao${temLugar ? ' leve' : ''}`} onClick={guardar}><Icone nome="estacionar" tam={20} />{longe ? 'Marcar no mapa' : temLugar ? 'Guardar aqui' : 'Guardar onde estou'}</button>
          {l && <button className="botao leve perigo" onClick={async () => { const volta = await apagarMinhaLoja(PAREI); avisar('Lugar apagado', volta) }}>Apagar</button>}
        </div>
      </section>
    </>
  )
}

function Conferir() {
  const { kv, avisar } = useDados()
  const itens = (kv.get('conferir') as ItemConferir[] | undefined) ?? CONFERIR
  const [novo, setNovo] = useState('')
  const [grupo, setGrupo] = useState<ItemConferir['grupo']>('sair')
  const gravar = (x: ItemConferir[]) => gravarKv('conferir', x)
  const daqui = itens.filter((i) => i.grupo === grupo)
  return (
    <>
      <h3>Para conferir</h3>
      <div className="partes" role="tablist">{(['sair', 'pagar'] as const).map((g) => <button key={g} role="tab" aria-selected={grupo === g} onClick={() => setGrupo(g)}>{g === 'sair' ? 'Antes de sair' : 'Antes de pagar'}</button>)}</div>
      <ul className="lista">{daqui.map((i) => (
        <li key={i.id} className={`item${i.feito ? ' comprado' : ''}`}>
          <label className="marca cresce"><input type="checkbox" checked={i.feito} onChange={(e) => gravar(itens.map((x) => (x.id === i.id ? { ...x, feito: e.target.checked } : x)))} /><strong>{i.texto}</strong></label>
          <button className="so-icone" aria-label={`Apagar ${i.texto}`} onClick={async () => { await gravar(itens.filter((x) => x.id !== i.id)); avisar('Item apagado', () => gravar(itens)) }}><Icone nome="fechar" tam={20} /></button>
        </li>
      ))}</ul>
      <form className="linha-campo acima" onSubmit={(e) => { e.preventDefault(); const t = novo.trim(); if (!t) return; void gravar([...itens, { id: novoId(), grupo, texto: t, feito: false }]); setNovo('') }}>
        <input value={novo} aria-label="Novo item para conferir" placeholder="Outro item" onChange={(e) => setNovo(e.target.value)} /><button className="botao" disabled={!novo.trim()}>Pôr</button>
      </form>
      {daqui.some((i) => i.feito) && <button className="texto" onClick={() => gravar(itens.map((x) => (x.grupo === grupo ? { ...x, feito: false } : x)))}>Desmarcar todos</button>}
    </>
  )
}

function Frases() {
  const [aberta, setAberta] = useState<number | null>(null)
  const f = aberta === null ? null : FRASES[aberta]!
  return (
    <>
      <p className="fraco antes">Toque para mostrar a frase grande ao vendedor.</p>
      <ul className="lista">{FRASES.map((x, i) => <li key={x.es}><button className="linha-simples" onClick={() => setAberta(i)}><span className="corpo"><strong lang="es">{x.es}</strong><span className="sub">{x.pt}</span></span></button></li>)}</ul>
      {f && <button className="cartaz" autoFocus onClick={() => setAberta(null)} aria-label={`${f.es} Tocar para fechar`}><strong lang="es">{f.es}</strong><span>{f.pt}</span><small>Toque para fechar</small></button>}
    </>
  )
}
