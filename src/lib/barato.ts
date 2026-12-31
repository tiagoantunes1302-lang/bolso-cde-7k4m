import type { Preco, Produto } from './db.ts'

/** Para cada loja, os produtos que têm nela o menor preço. No empate, valem todas. Olha o que falta comprar; sem lista, olha tudo. */
export function maisBaratos(produtos: Produto[], precos: Map<string, Preco[]>, emUsd: (p: Preco) => number): Map<string, string[]> {
  const falta = produtos.filter((p) => p.naLista && !p.comprado)
  const r = new Map<string, string[]>()
  for (const p of falta.length ? falta : produtos) {
    const ps = precos.get(p.id) ?? []
    const menor = Math.min(...ps.map(emUsd))
    for (const l of new Set(ps.filter((x) => emUsd(x) < menor + 0.005).map((x) => x.lojaId))) r.set(l, [...(r.get(l) ?? []), p.id])
  }
  return r
}
