import { useMemo, useState } from 'react'
import { useDados } from '../estado.tsx'
import { entregarArquivo, exportarBackup } from '../lib/backup.ts'
import { gravarKv, type Preco, type Produto } from '../lib/db.ts'
import { lerPreco, MOEDAS, SIMBOLO, type Moeda } from '../lib/moeda.ts'
import { fazerConta, type Dinheiro } from '../lib/viagem.ts'

/** A lista de compras com a conta feita: a mesma em Minha lista e em Viagem. */
export function useConta() {
  const { produtos, precosDoProduto, precosDaLoja, emUsd, cotacao } = useDados()
  return useMemo(() => {
    const itens = produtos.filter((p) => p.naLista).toSorted((a, b) => Number(a.comprado) - Number(b.comprado) || a.criadoEm - b.criadoEm)
    const precoDe = (p: Produto): Preco | undefined => {
      const ps = (precosDoProduto.get(p.id) ?? []).toSorted((a, b) => emUsd(a) - emUsd(b) || precosDaLoja.get(b.lojaId)!.length - precosDaLoja.get(a.lojaId)!.length)
      return (p.lojaId && ps.find((x) => x.lojaId === p.lojaId)) || ps[0]
    }
    return { itens, precoDe, conta: fazerConta(itens, precoDe, cotacao) }
  }, [produtos, precosDoProduto, precosDaLoja, emUsd, cotacao])
}

/** Valor em dinheiro que se guarda enquanto digita. */
export function CampoValor({ rotulo, valor, aoSalvar, moedas = MOEDAS }: { rotulo: string; valor: Dinheiro | null; aoSalvar: (v: Dinheiro | null) => unknown; moedas?: Moeda[] }) {
  const [moeda, setMoeda] = useState<Moeda>(valor?.moeda ?? moedas[0]!)
  const [txt, setTxt] = useState(valor ? String(valor.valor).replace('.', ',') : '')
  const ruim = txt.trim() !== '' && lerPreco(txt, moeda) === null
  const guardar = (t: string, m: Moeda) => {
    if (!t.trim()) return void aoSalvar(null)
    const v = lerPreco(t, m)
    if (v !== null) void aoSalvar({ valor: v, moeda: m })
  }
  return (
    <div className="campo valor">
      <span>{rotulo}</span>
      <div className="linha-campo">
        {moedas.length > 1 ? <select aria-label={`Moeda: ${rotulo}`} value={moeda} onChange={(e) => { const m = e.target.value as Moeda; setMoeda(m); guardar(txt, m) }}>{moedas.map((m) => <option key={m} value={m}>{SIMBOLO[m]}</option>)}</select> : <b>{SIMBOLO[moeda]}</b>}
        <input inputMode="decimal" autoComplete="off" aria-label={rotulo} placeholder="0" value={txt} onChange={(e) => { setTxt(e.target.value); guardar(e.target.value, moeda) }} />
      </div>
      {ruim && <p className="fechada">Não entendi esse valor.</p>}
    </div>
  )
}

/** Quantos preços entraram ou mudaram desde a última cópia. */
export function useSemBackup(): number {
  const { precos, kv } = useDados()
  const em = (kv.get('ultimoBackup') as number | undefined) ?? 0
  return precos.filter((p) => !p.origem && p.em > em).length
}
export function useFazerBackup() {
  const { avisar } = useDados()
  return async () => {
    const agora = Date.now()
    const foi = await entregarArquivo(await exportarBackup(), `bolso-cde-${new Date().toLocaleDateString('sv-SE')}.json`)
    if (foi) { await gravarKv('ultimoBackup', agora); avisar('Cópia feita. Guarde o arquivo fora do celular.') }
  }
}

export function useCompartilhar() {
  const { avisar } = useDados()
  return async (text: string) => {
    if (navigator.share) { try { await navigator.share({ text }); return } catch (e) { if ((e as Error).name === 'AbortError') return } }
    try { await navigator.clipboard.writeText(text); avisar('Copiado. Agora é só colar na conversa.') } catch { avisar('O celular não deixou compartilhar.') }
  }
}
