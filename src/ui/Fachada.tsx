import type { CSSProperties, ReactNode } from 'react'
import type { Categoria } from '../lib/categorias.ts'
import { COR } from './cores.ts'
import { IconeCategoria } from './Icone.tsx'

const cor = (c: Categoria) => ({ '--c': COR[c] }) as CSSProperties
export const Toldo = ({ cat, n = 5 }: { cat: Categoria; n?: number }) => <span className="toldo" style={cor(cat)} aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>

/** Fachada pequena: marca a loja nas listas. */
export const Placa = ({ cat, passar }: { cat: Categoria; passar?: boolean }) => (
  <span className={`placa${passar ? ' passar' : ''}`} style={cor(cat)}><Toldo cat={cat} /><IconeCategoria cat={cat} tam={22} /></span>
)

/** Rua de lojas, para a primeira tela e as listas vazias. */
export function Rua({ cats }: { cats: Categoria[] }) {
  return (
    <div className="rua" aria-hidden="true">
      {cats.map((c, i) => <div key={c} className="predio" style={{ ...cor(c), height: [104, 132, 92][i % 3] }}><Toldo cat={c} /><div className="porta"><IconeCategoria cat={c} tam={34} /></div></div>)}
    </div>
  )
}
export function Vazio({ cats, titulo, children }: { cats: Categoria[]; titulo: string; children?: ReactNode }) {
  return <div className="vazio-grande"><Rua cats={cats} /><h2>{titulo}</h2>{children}</div>
}
