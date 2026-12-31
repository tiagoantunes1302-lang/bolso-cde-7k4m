import { useEffect, useState } from 'react'
import { useDados } from '../estado.tsx'
import { db, type Produto } from '../lib/db.ts'
import { idPerfume } from '../lib/pacote.ts'

const ARQUIVOS = import.meta.glob<string>('../perfumes/*.webp', { eager: true, query: '?url', import: 'default' })
/** A foto do produto: a que vem com o app ou, nos outros, a que eu tirei ao anotar o preço. */
export function Retrato({ p, abre }: { p: Produto | undefined; abre?: boolean }) {
  const { precosDoProduto } = useDados()
  const [grande, setGrande] = useState(false)
  const [minha, setMinha] = useState<string>()
  const pronta = p && ARQUIVOS[`../perfumes/${idPerfume(p)}.webp`]
  const fotoId = p && !pronta ? (precosDoProduto.get(p.id) ?? []).toSorted((a, b) => b.em - a.em).find((x) => x.fotoId)?.fotoId : undefined
  useEffect(() => {
    if (!fotoId) return setMinha(undefined)
    let u: string | undefined
    let vivo = true
    void db.fotos.get(fotoId).then((f) => { if (f && vivo) setMinha((u = URL.createObjectURL(f.blob))) })
    return () => { vivo = false; if (u) URL.revokeObjectURL(u) }
  }, [fotoId])
  const src = pronta ?? minha
  if (!p || !src) return null
  if (!abre) return <img className={`retrato${pronta ? '' : ' minha'}`} src={src} alt="" />
  return (
    <button className={grande ? 'foto grande' : 'retrato-botao'} onClick={() => setGrande(!grande)} aria-label={grande ? 'Fechar foto' : `Ver foto: ${p.nome}`}>
      <img className={grande ? '' : `retrato maior${pronta ? '' : ' minha'}`} src={src} alt={p.nome} />
    </button>
  )
}
