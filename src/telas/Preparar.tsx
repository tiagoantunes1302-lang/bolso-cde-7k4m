import { useEffect, useState } from 'react'
import { useDados, useMidia } from '../estado.tsx'
import { gravarKv } from '../lib/db.ts'
import { baixarMapa, estadoOffline, garantirApp, garantirLojas } from '../lib/offline.ts'
import { Rua } from '../ui/Fachada.tsx'
import { Icone } from '../ui/Icone.tsx'

const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const ehAndroid = /Android/.test(navigator.userAgent)
let convite: BeforeInstallPromptEvent | null = null
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e as BeforeInstallPromptEvent; dispatchEvent(new Event('convite')) })

type Passo = 'espera' | 'andando' | 'pronto' | 'erro'
export function Preparar() {
  const { gps } = useDados()
  const instalado = useMidia('(display-mode: standalone)') || (navigator as { standalone?: boolean }).standalone === true
  const [baixarAqui, setBaixarAqui] = useState(false)
  const [temConvite, setTemConvite] = useState(convite !== null)
  const [app, setApp] = useState<Passo>('espera')
  const [lojas, setLojas] = useState<Passo>('espera')
  const [mapa, setMapa] = useState<Passo>('espera')
  const [mb, setMb] = useState([0, __MAPA__.bytes])
  const [erro, setErro] = useState('')
  useEffect(() => { const f = () => setTemConvite(true); addEventListener('convite', f); return () => removeEventListener('convite', f) }, [])

  async function baixar() {
    setErro('')
    void navigator.storage?.persist?.()
    const passo = async (por: (p: Passo) => void, f: () => Promise<void>) => {
      por('andando')
      try { await f(); por('pronto') } catch (e) { por('erro'); throw e }
    }
    const r = await Promise.allSettled([
      passo(setApp, garantirApp),
      passo(setLojas, garantirLojas),
      passo(setMapa, async () => { if ((await estadoOffline()).mapa !== 'pronto') await baixarMapa((a, b) => setMb([a, b])) }),
    ])
    const falha = r.find((x) => x.status === 'rejected')
    if (falha) setErro(falha.reason instanceof TypeError ? 'Sem conexão. Confira a internet e tente de novo.' : (falha.reason as Error).message)
  }
  const comecar = instalado || baixarAqui
  useEffect(() => { if (comecar) void baixar() }, [comecar])
  const tudo = app === 'pronto' && lojas === 'pronto' && mapa === 'pronto'
  const f = (n: number) => (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })

  if (!comecar)
    return (
      <main className="tela preparar">
        <div className="cena"><Rua cats={['perfumaria', 'eletronicos', 'shopping', 'bebidas']} /></div>
        <h1>Instale o app no celular</h1>
        <p>Veja as lojas de Ciudad del Este perto de você, anote preços e compare. Tudo sem internet.</p>
        <p>{ehIphone ? 'No iPhone, o app instalado guarda os dados separado do Safari. Instale primeiro e baixe o mapa já dentro dele.' : 'Instalado, ele abre pelo ícone mesmo sem sinal.'}</p>
        {ehIphone ? (
          <ol className="passos">
            <li>Abra esta página no Safari.</li>
            <li>Toque em <Icone nome="compartilhar" tam={20} /> <strong>Compartilhar</strong>.</li>
            <li>Toque em <strong>Adicionar à Tela de Início</strong> e depois em <strong>Adicionar</strong>.</li>
            <li>Abra o <strong>Bolso CDE</strong> pelo ícone novo.</li>
          </ol>
        ) : temConvite ? <button className="botao" onClick={async () => { await convite?.prompt(); if ((await convite?.userChoice)?.outcome === 'accepted') setBaixarAqui(true) }}>Instalar o app</button>
        : <ol className="passos">
            <li>{ehAndroid ? 'No Chrome, toque nos três pontos do canto.' : 'Abra este endereço no celular.'}</li>
            <li>{ehAndroid ? <>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</> : <>No Chrome ou no Safari, escolha <strong>adicionar à tela de início</strong>.</>}</li>
            <li>Abra o <strong>Bolso CDE</strong> pelo ícone novo.</li>
          </ol>}
        <button className="botao leve" onClick={() => setBaixarAqui(true)}>{ehIphone ? 'Já uso assim, baixar neste navegador' : 'Baixar neste navegador'}</button>
      </main>
    )

  const linha = (nome: string, p: Passo, det: string) => <li data-passo={p}><span>{nome}</span><span>{p === 'pronto' ? <><Icone nome="certo" tam={20} />pronto</> : p === 'erro' ? 'não baixou' : det}</span></li>
  return (
    <main className="tela preparar">
      <div className="cena"><Rua cats={['perfumaria', 'eletronicos', 'shopping', 'bebidas']} /></div>
      <h1>{tudo ? 'Pronto para usar sem internet' : 'Baixando para o celular'}</h1>
      {!tudo && <p>Só desta vez. Deixe esta tela aberta.</p>}
      <ul className="baixas">
        {linha('App', app, 'guardando')}
        {linha('Lojas', lojas, 'guardando')}
        {linha('Mapa da cidade', mapa, `${f(mb[0]!)} de ${f(mb[1]!)} MB`)}
      </ul>
      <div className="barra" role="progressbar" aria-label="Mapa" aria-valuemin={0} aria-valuemax={100} aria-valuenow={mapa === 'pronto' ? 100 : Math.round((mb[0]! / mb[1]!) * 100)}><i style={{ width: `${mapa === 'pronto' ? 100 : (mb[0]! / mb[1]!) * 100}%` }} /></div>
      {erro && <><p className="erro" role="alert">{erro}</p><button className="botao" onClick={baixar}>Tentar de novo</button></>}
      {tudo && <><p>O celular vai pedir para usar sua localização. Ela serve para mostrar onde você está e não sai do aparelho.</p>
        <button className="botao" onClick={() => { gps.ligar(); void gravarKv('preparado', true) }}>Abrir o mapa</button></>}
    </main>
  )
}
