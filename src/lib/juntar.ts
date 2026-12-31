/** Espaço que um cartão com foto e etiqueta ocupa na tela, em pontos. */
const LARGO = 92
const ALTO = 100

/** Junta as lojas que ficariam uma por cima da outra neste zoom. A primeira de cada grupo segura o lugar, então a ordem importa. */
export function juntar<T extends { lat: number; lon: number }>(itens: T[], zoom: number): T[][] {
  const mundo = 512 * 2 ** zoom
  const grupos: { x: number; y: number; itens: T[] }[] = []
  for (const i of itens) {
    const x = ((i.lon + 180) / 360) * mundo
    const y = (0.5 - Math.log(Math.tan(Math.PI / 4 + (i.lat * Math.PI) / 360)) / (2 * Math.PI)) * mundo
    const perto = grupos.filter((g) => Math.abs(g.x - x) < LARGO && Math.abs(g.y - y) < ALTO).toSorted((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
    if (perto) perto.itens.push(i)
    else grupos.push({ x, y, itens: [i] })
  }
  return grupos.map((g) => g.itens)
}
