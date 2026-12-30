import type { Categoria } from '../lib/categorias.ts'

/** A cor diz o tipo de loja: a mesma no toldo do pino, na lista e nos filtros. */
export const COR: Record<Categoria, string> = {
  shopping: '#D42A5B', eletronicos: '#0B6BDB', perfumaria: '#A03CC8', farmacia: '#127A41', roupas: '#C64312', casa: '#9A5B22', bebidas: '#8C1D45',
  mercado: '#4B740F', esporte: '#087983', auto: '#47556E', ferramentas: '#966000', otica: '#5B49C2', papelaria: '#287A66', infantil: '#C92673', outras: '#61718C',
}
export const CURTO: Record<Categoria, string> = {
  shopping: 'Shoppings', eletronicos: 'Eletrônicos', perfumaria: 'Perfumes', farmacia: 'Farmácias', roupas: 'Roupas', casa: 'Casa', bebidas: 'Bebidas',
  mercado: 'Mercados', esporte: 'Esporte', auto: 'Carros e pneus', ferramentas: 'Ferramentas', otica: 'Óticas e joias', papelaria: 'Papelaria', infantil: 'Infantil', outras: 'Outras',
}
