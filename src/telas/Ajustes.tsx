import { useEffect, useState } from 'react'
import { useDados, useOnline } from '../estado.tsx'
import { db, gravarKv } from '../lib/db.ts'
import { entregarArquivo, gerarCsv, importarBackup } from '../lib/backup.ts'
import { formatar, lerPreco } from '../lib/moeda.ts'
import { baixarMapa, estadoOffline, garantirApp, garantirLojas, type EstadoOffline } from '../lib/offline.ts'
import { Icone } from '../ui/Icone.tsx'
import { Topo } from '../ui/pecas.tsx'
import { useFazerBackup } from '../ui/viagem.tsx'

export function Ajustes() {
  const d = useDados()
  const { cotacao, avisar, kv, lojas, produtos, precos } = d
  const online = useOnline()
  const fazerBackup = useFazerBackup()
  const [est, setEst] = useState<EstadoOffline | null>(null)
  const [brl, setBrl] = useState(String(cotacao.brl).replace('.', ','))
  const [pyg, setPyg] = useState(String(cotacao.pyg))
  const [baixando, setBaixando] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [guardado, setGuardado] = useState<boolean | null>(null)
  const ver = () => estadoOffline().then(setEst)
  useEffect(() => { void ver(); void navigator.storage?.persisted?.().then(setGuardado) }, [])
  useEffect(() => { setBrl(String(cotacao.brl).replace('.', ',')); setPyg(String(cotacao.pyg)) }, [cotacao.brl, cotacao.pyg])
  const [a, m, dia] = cotacao.data.split('-')
  const dataCot = `${dia}/${m}/${a}`

  async function salvarCotacao() {
    // aqui vírgula e ponto são sempre decimais no dólar: 5,677 não é cinco mil
    const b = Number(brl.trim().replace(',', '.'))
    const g = lerPreco(pyg, 'PYG')
    if (!(b > 0.5 && b < 100) || !g || g < 500) return setErro('Confira os valores. Exemplo: 5,68 e 6.186.')
    setErro('')
    if (b === cotacao.brl && g === cotacao.pyg) return
    await gravarKv('cotacao', { brl: b, pyg: g, data: new Date().toLocaleDateString('sv-SE') })
    avisar('Cotação salva')
  }
  async function baixarTudo() {
    setErro('')
    try {
      setBaixando('Guardando…')
      await garantirLojas()
      if (est?.mapa !== 'pronto') { await baixarMapa((x, y) => setBaixando(`Mapa: ${Math.round((x / y) * 100)}%`)); await garantirApp(); location.reload(); return }
      await garantirApp()
      avisar('Tudo pronto sem internet')
    } catch (e) { setErro(e instanceof TypeError ? 'Sem conexão. Confira a internet e tente de novo.' : (e as Error).message) } finally { setBaixando(null); void ver() }
  }
  const nome = (ext: string) => `bolso-cde-${new Date().toLocaleDateString('sv-SE')}.${ext}`
  const linha = (rotulo: string, ok: boolean | undefined, det?: string) => <div><dt>{rotulo}</dt><dd className={ok ? 'aberta' : 'fechada'}>{est === null ? '…' : ok ? `pronto${det ? `, ${det}` : ''}` : 'falta baixar'}</dd></div>

  return (
    <div className="tela">
      <Topo titulo="Ajustes" />
      <div className="rola">
        {erro && <p className="erro" role="alert">{erro}</p>}
        <h3>Funciona sem internet?</h3>
        <dl className="ficha">
          {linha('Mapa', est ? est.mapa !== 'falta' : undefined)}
          {linha('Lojas', (est?.lojas ?? 0) > 0, `${lojas.length} lojas`)}
          {linha('App', est?.app)}
          {linha('Minha lista', true, 'fica no celular')}
        </dl>
        {est && (est.mapa !== 'pronto' || !est.app || !est.lojas) && <button className="botao largo" disabled={!online || baixando !== null} onClick={baixarTudo}><Icone nome="baixar" tam={20} />{baixando ?? (est.mapa === 'velho' ? 'Baixar mapa mais novo' : 'Baixar o que falta')}</button>}
        {guardado === false && <p className="fraco">O celular ainda pode apagar os dados se ficar sem espaço. Instalar o app e fazer backup evita isso.</p>}

        <h3>Cotação do dólar</h3>
        <form onSubmit={(e) => { e.preventDefault(); void salvarCotacao() }}>
          <div className="duas">
            <label className="campo"><span>1 US$ em R$</span><input inputMode="decimal" value={brl} onChange={(e) => setBrl(e.target.value)} /></label>
            <label className="campo"><span>1 US$ em G$</span><input inputMode="numeric" value={pyg} onChange={(e) => setPyg(e.target.value)} /></label>
          </div>
          <p className="fraco">{formatar(cotacao.brl, 'BRL')} em {dataCot}, {cotacao.minha ? 'digitada por você' : `do ${cotacao.fonte}`}. A loja costuma usar um valor maior: pergunte e ajuste aqui.</p>
          <div className="botoes"><button className="botao">Salvar cotação</button>{cotacao.minha && <button type="button" className="botao leve" onClick={() => db.kv.delete('cotacao')}>Voltar à original</button>}</div>
        </form>

        <h3>Cópia de segurança</h3>
        <p className="fraco">{precos.length} preços e {produtos.length} produtos, com as fotos.</p>
        <div className="botoes">
          <button className="botao leve" onClick={fazerBackup}><Icone nome="baixar" tam={20} />Exportar backup</button>
          <label className="botao leve"><Icone nome="enviar" tam={20} />Importar backup
            <input type="file" accept="application/json,.json" className="escondido" onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (precos.length && !confirm('O que está no arquivo vai substituir os itens iguais deste celular. O resto fica como está. Continuar?')) return
              try { const r = await importarBackup(await f.text()); setErro(''); avisar(`Voltaram ${r.produtos} produtos, ${r.precos} preços e ${r.fotos} fotos`) } catch (x) { setErro((x as Error).message) }
            }} /></label>
          <button className="botao leve" onClick={() => entregarArquivo(new Blob([gerarCsv(produtos, precos, d.porId, cotacao)], { type: 'text/csv;charset=utf-8' }), nome('csv'))}><Icone nome="baixar" tam={20} />Exportar planilha (CSV)</button>
        </div>

        <h3>De onde vêm os dados</h3>
        <p className="fraco">Lojas e mapa: © colaboradores do OpenStreetMap, licença ODbL, baixados em {new Date(String(kv.get('geradoEm'))).toLocaleDateString('pt-BR')}. São feitos por voluntários: algumas lojas podem ter fechado ou mudado. Cada loja mostra a data do registro.</p>
        <p className="fraco">Os preços marcados “Compras Paraguai” foram copiados dos prints de 30 e 31/12/2026. Preço e estoque mudam: confirme com a loja. As fotos são dos sites das lojas e das marcas e dos mesmos prints. “Inspirado em” vem de avaliações de quem usa e de lojas, não das marcas.</p>
        <p className="fraco">Preços, fotos e lista ficam só neste celular.</p>
      </div>
    </div>
  )
}
