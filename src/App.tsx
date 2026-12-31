import { useEffect, useMemo, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { ir, useDados, useRota } from './estado.tsx'
import { garantirLojas } from './lib/offline.ts'
import { aplicarPacote } from './lib/pacote.ts'
import { Ajustes } from './telas/Ajustes.tsx'
import { Anotar } from './telas/Anotar.tsx'
import { EditarLoja } from './telas/EditarLoja.tsx'
import { TelaLista } from './telas/Lista.tsx'
import { Preparar } from './telas/Preparar.tsx'
import { TelaProduto, TelaProdutos } from './telas/Produtos.tsx'
import { TelaViagem } from './telas/Viagem.tsx'
import { useSemBackup } from './ui/viagem.tsx'
import { TelaMapa } from './telas/TelaMapa.tsx'
import { Icone, type NomeIcone } from './ui/Icone.tsx'

/** O que veio do "compartilhar" do Android. Lido uma vez e tirado do endereço. */
function lerCompartilhado(): string | null {
  const q = new URLSearchParams(location.search)
  const v = [q.get('link'), q.get('texto'), q.get('titulo')].filter(Boolean) as string[]
  if (!location.search) return null
  history.replaceState(null, '', location.pathname + location.hash)
  if (!v.length) return null
  return (v.find((x) => /https?:\/\//.test(x)) ?? v[0]!).replace(/\s*\n\s*/g, ' ')
}
const recebido = lerCompartilhado()

const MAPAS = ['mapa', 'loja', 'ponto', 'ir', 'marcar']
const TELA_CHEIA = ['anotar', 'editar', 'marcar']

export function App() {
  const { kv, gps, aviso, avisar, fecharAviso, lojas } = useDados()
  const rota = useRota()
  const semBackup = useSemBackup()
  const preparado = kv.get('preparado') === true
  const [compartilhado] = useState(recebido)
  const { needRefresh: [temNova], updateServiceWorker } = useRegisterSW()
  useEffect(() => {
    if (!preparado) return
    void garantirLojas().catch((e) => console.warn('Lojas não atualizadas agora:', e))
    void aplicarPacote().then((r) => { if (r) avisar(`${r.produtos === 1 ? '1 perfume' : `${r.produtos} perfumes`} e ${r.precos === 1 ? '1 preço' : `${r.precos} preços`} entraram na sua lista`) })
    if (gps.situacao === 'parado') gps.ligar()
  }, [preparado])
  useEffect(() => { if (preparado && compartilhado) ir('lista', true) }, [preparado])

  const noMapa = MAPAS.includes(rota.nome)
  const tela = useMemo(() => {
    switch (rota.nome) {
      case 'produtos': return <TelaProdutos />
      case 'produto': return <TelaProduto key={rota.id} id={rota.id} />
      case 'lista': return <TelaLista compartilhado={compartilhado} />
      case 'viagem': return <TelaViagem />
      case 'ajustes': return <Ajustes />
      case 'anotar': return <Anotar rota={rota} />
      case 'editar': return <EditarLoja key={rota.id} rota={rota} />
      default: return null
    }
  }, [rota, compartilhado])
  if (!preparado) return <Preparar />
  const cheia = TELA_CHEIA.includes(rota.nome)
  const aba = (nome: string, rotulo: string, icone: NomeIcone, ativa: boolean, ponto = false) => <button key={nome} aria-current={ativa ? 'page' : undefined} onClick={() => ir(nome)}><i><Icone nome={icone} />{ponto && <b className="ponto" />}</i>{rotulo}</button>
  return (
    <div className={`app${cheia ? ' cheia' : ''}`}>
      <main>
        {lojas.length > 0 && <TelaMapa rota={rota} visivel={noMapa} />}
        {tela}
      </main>
      {temNova && !cheia && <div className="nova"><span>Versão nova pronta.</span><button onClick={() => updateServiceWorker(true)}>Atualizar</button></div>}
      {aviso && <div className="aviso" role="status" key={aviso.n}><span>{aviso.texto}</span>{aviso.desfazer && <button onClick={async () => { const f = aviso.desfazer!; fecharAviso(); await f() }}>Desfazer</button>}</div>}
      {!cheia && (
        <nav className="abas" aria-label="Principal">
          {aba('', 'Mapa', 'mapa', noMapa)}
          {aba('produtos', 'Produtos', 'etiqueta', rota.nome === 'produtos' || rota.nome === 'produto')}
          {aba('lista', 'Minha lista', 'lista', rota.nome === 'lista')}
          {aba('viagem', 'Viagem', 'viagem', rota.nome === 'viagem' || rota.nome === 'ajustes', semBackup >= 5)}
          <button className="anotar-ja" onClick={() => ir(rota.nome === 'loja' || rota.nome === 'ir' ? `anotar?loja=${encodeURIComponent(rota.id)}` : 'anotar')}><Icone nome="mais" />Anotar</button>
        </nav>
      )}
    </div>
  )
}
