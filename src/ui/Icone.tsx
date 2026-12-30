import {
  ArrowDown, ArrowUp, BookOpen, Camera, Car, Check, ChevronLeft, ChevronRight, ClipboardPaste, Clock, Download, ExternalLink, Flag, Glasses,
  History, Link, ListChecks, LocateFixed, Luggage, Map as MapaIcone, MapPin, MessageCircle, Minus, Navigation, Pencil, Phone, Pill, Plus, Route, Search, Settings, Share, Shirt,
  ShoppingBag, ShoppingBasket, Smartphone, Sofa, SprayCan, SquareParking, Star, Store, Tag, ToyBrick, Trash2, TriangleAlert, Upload, Volleyball, Wine, Wrench, X, type IconNode,
} from 'lucide'
import { createElement } from 'react'
import type { Categoria } from '../lib/categorias.ts'

export const ICONES = {
  baixo: ArrowDown, cima: ArrowUp, camera: Camera, certo: Check, voltar: ChevronLeft, avancar: ChevronRight, colar: ClipboardPaste, relogio: Clock,
  baixar: Download, externo: ExternalLink, passar: Flag, historico: History, link: Link, lista: ListChecks, mira: LocateFixed, mapa: MapaIcone, pino: MapPin,
  mensagem: MessageCircle, menos: Minus, ir: Navigation, editar: Pencil, telefone: Phone, mais: Plus, buscar: Search, ajustes: Settings, compartilhar: Share,
  etiqueta: Tag, apagar: Trash2, aviso: TriangleAlert, enviar: Upload, fechar: X, viagem: Luggage, estrela: Star, estacionar: SquareParking, caminho: Route,
} satisfies Record<string, IconNode>
export type NomeIcone = keyof typeof ICONES

export const ICONE_CATEGORIA: Record<Categoria, IconNode> = {
  shopping: Store, eletronicos: Smartphone, perfumaria: SprayCan, farmacia: Pill, roupas: Shirt, casa: Sofa, bebidas: Wine, mercado: ShoppingBasket,
  esporte: Volleyball, auto: Car, ferramentas: Wrench, otica: Glasses, papelaria: BookOpen, infantil: ToyBrick, outras: ShoppingBag,
}

function Desenho({ no, tam }: { no: IconNode; tam: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {no.map(([t, a], i) => createElement(t, { ...a, key: i }))}
    </svg>
  )
}
export const Icone = ({ nome, tam = 24 }: { nome: NomeIcone; tam?: number }) => <Desenho no={ICONES[nome]} tam={tam} />
export const IconeCategoria = ({ cat, tam = 24 }: { cat: Categoria; tam?: number }) => <Desenho no={ICONE_CATEGORIA[cat]} tam={tam} />
