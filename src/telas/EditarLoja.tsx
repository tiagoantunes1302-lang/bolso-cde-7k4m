import { useState } from 'react'
import { ir, useDados, voltar, type Rota } from '../estado.tsx'
import { CATEGORIAS, type Categoria } from '../lib/categorias.ts'
import { gravarKv, lerKv, mudarLoja, type MinhaLoja } from '../lib/db.ts'
import { textoDistancia } from '../lib/geo.ts'
import type { Semana } from '../lib/horario.ts'
import { novoId } from '../lib/texto.ts'
import { Topo } from '../ui/pecas.tsx'
import { apagarMinhaLoja } from './PaginaLoja.tsx'

const GRUPOS = [['Segunda a sexta', [1, 2, 3, 4, 5]], ['Sábado', [6]], ['Domingo', [0]]] as const
const paraHora = (m: number | undefined) => (m === undefined ? '' : `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
const paraMin = (h: string) => { const [a, b] = h.split(':').map(Number); return a! * 60 + b! }

export function EditarLoja({ rota }: { rota: Rota }) {
  const { porId, gps, porPerto, avisar } = useDados()
  const nova = rota.id === 'nova'
  const l = nova ? undefined : porId.get(rota.id)
  const [nome, setNome] = useState(l?.nome ?? rota.p.get('nome') ?? '')
  const [cat, setCat] = useState<Categoria>(l?.categoria ?? 'outras')
  const [end, setEnd] = useState(l?.endereco ?? '')
  const [zap, setZap] = useState(l?.whatsapp ?? '')
  const [tel, setTel] = useState(l?.telefone ?? '')
  const [aqui, setAqui] = useState(porPerto)
  const [horas, setHoras] = useState(GRUPOS.map(([, dias]) => { const f = l?.semana?.[dias[0]]?.[0]; return [paraHora(f?.[0]), paraHora(f?.[1])] as [string, string] }))
  const [mexeuHora, setMexeuHora] = useState(false)
  const [erro, setErro] = useState('')
  if (!nova && !l) return <div className="tela"><Topo titulo="Loja" /><p className="vazio">Não achei esta loja.</p></div>

  async function salvar() {
    if (!nome.trim()) return setErro('Diga o nome da loja.')
    const muda: Partial<MinhaLoja> = {}
    const por = <K extends keyof MinhaLoja>(k: K, v: MinhaLoja[K], antes: unknown) => { if (nova || v !== antes) muda[k] = v }
    por('nome', nome.trim(), l?.nome)
    por('categoria', cat, l?.categoria)
    por('endereco', end.trim() || null, l?.endereco)
    por('whatsapp', zap.trim() || null, l?.whatsapp)
    por('telefone', tel.trim() || null, l?.telefone)
    if (mexeuHora) {
      const s: Semana = [[], [], [], [], [], [], []]
      for (const [i, [, dias]] of GRUPOS.entries()) {
        const [a, b] = horas[i]!
        if (Boolean(a) !== Boolean(b)) return setErro('Preencha a hora de abrir e a de fechar.')
        if (a && b) for (const d of dias) { const x = paraMin(a), y = paraMin(b); s[d] = [[x, y <= x ? y + 1440 : y]] }
      }
      muda.semana = s.some((d) => d.length) ? s : null
    }
    const id = nova ? `minha:${novoId()}` : l!.id
    if (nova) { muda.minha = true; muda.lat = aqui && gps.pos ? gps.pos.lat : null; muda.lon = aqui && gps.pos ? gps.pos.lon : null; muda.link = rota.p.get('link'); if (rota.p.get('passar')) muda.queroPassar = true }
    await mudarLoja(id, muda)
    avisar(nova ? 'Loja cadastrada' : 'Loja atualizada')
    if (!nova) return voltar(`loja/${encodeURIComponent(id)}`)
    if (rota.p.get('anotar')) {
      // volta para a anotação com a loja nova já escolhida e sem perder o que foi digitado
      const r = await lerKv<object | null>('rascunho', null)
      if (r) await gravarKv('rascunho', { ...r, lojaId: id })
      return ir(`anotar?loja=${encodeURIComponent(id)}`, true)
    }
    ir(muda.lat == null ? `marcar/${encodeURIComponent(id)}` : `loja/${encodeURIComponent(id)}`, true)
  }

  return (
    <form className="tela" onSubmit={(e) => { e.preventDefault(); void salvar() }} noValidate>
      <Topo titulo={nova ? 'Cadastrar loja' : 'Editar loja'} acao={<button className="botao" type="submit">Salvar</button>} />
      <div className="rola">
        {erro && <p className="erro" role="alert">{erro}</p>}
        <label className="campo"><span>Nome</span><input value={nome} autoFocus={nova} onChange={(e) => { setNome(e.target.value); setErro('') }} /></label>
        <label className="campo"><span>Categoria</span><select value={cat} onChange={(e) => setCat(e.target.value as Categoria)}>{Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {nova && (porPerto
          ? <label className="marca"><input type="checkbox" checked={aqui} onChange={(e) => setAqui(e.target.checked)} /><span>Estou nela agora <small>Usa a minha posição, com precisão de {textoDistancia(gps.pos!.precisao)}</small></span></label>
          : <p className="fraco">Depois de salvar, você marca o local no mapa.</p>)}
        <label className="campo"><span>Endereço, andar ou número</span><input value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <label className="campo"><span>WhatsApp</span><input type="tel" value={zap} placeholder="+595…" onChange={(e) => setZap(e.target.value)} /></label>
        <label className="campo"><span>Telefone</span><input type="tel" value={tel} onChange={(e) => setTel(e.target.value)} /></label>
        <h3>Horário</h3>
        {GRUPOS.map(([rotulo], i) => (
          <div className="horas" key={rotulo}><span>{rotulo}</span>
            {[0, 1].map((k) => <input key={k} type="time" aria-label={`${rotulo}, ${k ? 'fecha' : 'abre'}`} value={horas[i]![k]} onChange={(e) => { setMexeuHora(true); setHoras(horas.map((h, j) => (j === i ? (k ? [h[0], e.target.value] : [e.target.value, h[1]]) : h))) }} />)}
          </div>
        ))}
        <p className="fraco">Deixe em branco nos dias em que fecha.</p>
        {l?.minha && <button type="button" className="botao leve perigo largo" onClick={async () => { const desfazer = await apagarMinhaLoja(l.id); avisar('Loja apagada', desfazer); ir('', true) }}>Apagar loja</button>}
      </div>
    </form>
  )
}
