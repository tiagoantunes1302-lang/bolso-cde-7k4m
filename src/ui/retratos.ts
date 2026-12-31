import type { Produto } from '../lib/db.ts'
import { idPerfume } from '../lib/pacote.ts'

const ARQUIVOS = import.meta.glob<string>('../perfumes/*.webp', { eager: true, query: '?url', import: 'default' })
/** A foto que vem com o app, se este produto tiver uma. */
export const fotoPronta = (p: Produto): string | undefined => ARQUIVOS[`../perfumes/${idPerfume(p)}.webp`]
