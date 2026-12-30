/** Texto sem acento, minúsculo e sem pontuação: serve para comparar nomes. */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Distância de edição com troca de letras vizinhas, limitada para ser rápida. */
export function distanciaEdicao(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let antes2: number[] = []
  let antes = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const atual = [i]
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(antes[j]! + 1, atual[j - 1]! + 1, antes[j - 1]! + custo)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes2[j - 2]! + 1)
      atual.push(v)
    }
    antes2 = antes
    antes = atual
  }
  return antes[b.length]!
}

/**
 * Nota de quanto o texto combina com a busca (0 = não combina).
 * Todas as palavras precisam aparecer; aceita começo de palavra e erro pequeno.
 */
export function pontuar(busca: string, alvo: string): number {
  const q = normalizar(busca)
  const t = normalizar(alvo)
  if (!q || !t) return 0
  if (q === t) return 100
  if (t.startsWith(q)) return 90
  const palavras = t.split(' ')
  const colado = t.replaceAll(' ', '')
  if (colado.includes(q.replaceAll(' ', ''))) return 80
  let soma = 0
  for (const p of q.split(' ')) {
    if (palavras.includes(p)) soma += 70
    else if (palavras.some((w) => w.startsWith(p))) soma += 60
    // número errado é outro modelo: não tolera erro em termo com dígito
    else if (p.length >= 4 && !/\d/.test(p)) {
      const max = p.length >= 8 ? 2 : 1
      const perto = palavras.some(
        (w) => distanciaEdicao(p, w, max) <= max || (w.length > p.length && distanciaEdicao(p, w.slice(0, p.length), 1) <= 1),
      )
      if (!perto) return 0
      soma += 35
    } else return 0
  }
  return soma / q.split(' ').length
}

export const novoId = () => crypto.randomUUID()
