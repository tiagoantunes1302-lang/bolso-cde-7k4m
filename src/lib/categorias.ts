export const CATEGORIAS = {
  shopping: 'Shoppings e galerias',
  eletronicos: 'Eletrônicos e celulares',
  perfumaria: 'Perfumes e beleza',
  farmacia: 'Farmácias',
  roupas: 'Roupas e calçados',
  casa: 'Casa e móveis',
  bebidas: 'Bebidas',
  mercado: 'Mercados e alimentos',
  esporte: 'Esporte e lazer',
  auto: 'Carros, motos e pneus',
  ferramentas: 'Ferramentas e construção',
  otica: 'Óticas e joias',
  papelaria: 'Papelaria e livros',
  infantil: 'Brinquedos e bebês',
  outras: 'Outras lojas',
} as const
export type Categoria = keyof typeof CATEGORIAS

const POR_TAG: Record<string, Categoria> = {}
const por = (c: Categoria, tags: string) => tags.split(' ').forEach((t) => (POR_TAG[t] = c))
por('shopping', 'mall department_store')
por('eletronicos', 'electronics computer mobile_phone photo camera video_games hifi telecommunication radiotechnics')
por('perfumaria', 'perfumery cosmetics chemist beauty')
por('farmacia', 'medical_supply nutrition_supplements')
por('roupas', 'clothes shoes fabric bag boutique fashion accessories sewing leather')
por('casa', 'furniture houseware household interior_decoration bed lighting appliance curtain carpet kitchen florist garden_centre')
por('bebidas', 'alcohol beverages wine')
por('mercado', 'supermarket convenience bakery butcher greengrocer grocery food frozen_food seafood pastry confectionery coffee deli dairy ice_cream kiosk')
por('esporte', 'sports bicycle outdoor fishing hunting weapons musical_instrument')
por('auto', 'car car_parts tyres motorcycle motorcycle_parts')
por('ferramentas', 'hardware doityourself paint building_materials construction tiles trade electrical agrarian glaziery tools')
por('otica', 'optician jewelry watches')
por('papelaria', 'books stationery copyshop office_supplies newsagent')
por('infantil', 'toys baby_goods')

/** Serviços, e não lojas onde se compra algo para levar. */
export const FORA = new Set(
  'car_repair motorcycle_repair hairdresser laundry dry_cleaning travel_agency lottery bookmaker ticket tattoo massage funeral_directors money_lender pawnbroker vacant storage_rental locksmith tailor rental'.split(' '),
)

/** Quando a etiqueta do mapa é genérica, só uma palavra explícita no nome decide a categoria. */
const POR_NOME: [RegExp, Categoria][] = [
  [/\b(shopping|galeria|galerias|paseo|centro comercial)\b/, 'shopping'],
  [/\b(perfume|perfumes|perfumeria|perfumaria|cosmeticos)\b/, 'perfumaria'],
  [/\b(farmacia|pharma)\b/, 'farmacia'],
  [/\b(eletronicos|electronica|informatica|celulares|cell|eletronica)\b/, 'eletronicos'],
  [/\b(bodega|bebidas|bebida|beer|chopp)\b/, 'bebidas'],
  [/\b(despensa|minimarket|mini market|minimercado|autoservicio|supermercado|carniceria|chiperia|market)\b/, 'mercado'],
  [/\b(libreria|papeleria)\b/, 'papelaria'],
  [/\b(ferreteria|hierros|pinturas|pisos|materiales)\b/, 'ferramentas'],
  [/\b(muebles|colchones|electrodomesticos|hogar)\b/, 'casa'],
  [/\b(joyeria|joyas|optica)\b/, 'otica'],
  [/\b(boutique|novias|calzados|modas)\b/, 'roupas'],
  [/\b(baterias|repuestos|automotores|automoviles|autorepuestos|motos|motorsport)\b/, 'auto'],
]

export function categoriaDe(tag: string | undefined, nomeNormalizado: string, ehEdificio: boolean): Categoria {
  const nome = POR_NOME.find(([r]) => r.test(nomeNormalizado))?.[1]
  // "mall" foi usado por engano em muitas lojinhas; só vale no prédio inteiro ou com nome que confirme
  if (tag === 'mall') return nome ?? (ehEdificio ? 'shopping' : 'outras')
  return (tag && POR_TAG[tag]) || nome || 'outras'
}
