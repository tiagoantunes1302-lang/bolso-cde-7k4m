import type { Categoria } from './categorias.ts'
import type { Semana } from './horario.ts'

/** Loja como vem do arquivo público. Campo ausente é null e o app diz "não informado". */
export interface LojaBase {
  id: string
  nome: string
  categoria: Categoria
  lat: number | null
  lon: number | null
  endereco: string | null
  semana: Semana | null
  horarioTexto: string | null
  telefone: string | null
  whatsapp: string | null
  site: string | null
  instagram: string | null
  /** Data do último registro na fonte (AAAA-MM-DD). */
  registro: string | null
  fonte: 'osm' | 'compras-paraguai' | 'osm+compras-paraguai'
  link: string | null
  slug: string | null
  suspeita: boolean
}

export interface ArquivoLojas {
  versao: string
  geradoEm: string
  cotacao: { data: string; fonteBrl: string; fontePyg: string; brl: number; pyg: number }
  lojas: LojaBase[]
}
