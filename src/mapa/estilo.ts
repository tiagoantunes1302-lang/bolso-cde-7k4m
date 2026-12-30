import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl'
import { RAIZ } from '../lib/offline.ts'

const CLARO = { terra: '#E8EDF1', verde: '#D3E2D2', bloco: '#E1E7EC', agua: '#A9CBE0', predio: '#D8DFE6', rua: '#FFFFFF', beira: '#C3CDD7', avenida: '#FFFFFF', estrada: '#F6E7B4', beiraE: '#CDB978', texto: '#34425C', halo: '#F4F7F9', nomeAgua: '#34637F', limite: '#7D8AA3', grupo: '#14213D', grupoTxt: '#FFFFFF', azul: '#1D4ED8' }
const ESCURO: typeof CLARO = { terra: '#121C2E', verde: '#17302C', bloco: '#152135', agua: '#0B2B42', predio: '#1B2942', rua: '#2D3C57', beira: '#0D1524', avenida: '#3B4C6B', estrada: '#5B5231', beiraE: '#0D1524', texto: '#C6D2E4', halo: '#0F1828', nomeAgua: '#7FB2CF', limite: '#7D8AA3', grupo: '#DCE5F2', grupoTxt: '#14213D', azul: '#8FB0FF' }

const nome: ExpressionSpecification = ['coalesce', ['get', 'name:pt'], ['get', 'name'], ['get', 'name:es']]
const larg = (a: number, b: number, c: number): ExpressionSpecification => ['interpolate', ['exponential', 1.6], ['zoom'], 12, a, 16, b, 19, c]
export const VAZIO = { type: 'FeatureCollection' as const, features: [] }

export function estilo(escuro: boolean): StyleSpecification {
  const c = escuro ? ESCURO : CLARO
  const rua = (id: string, kinds: string[], cor: string, beira: string, l: [number, number, number], minzoom = 0): StyleSpecification['layers'] => {
    const filter: ExpressionSpecification = ['in', ['get', 'kind'], ['literal', kinds]]
    const base = { type: 'line' as const, source: 'base', 'source-layer': 'roads', filter, minzoom, layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const } }
    return [
      { ...base, id: `${id}-beira`, paint: { 'line-color': beira, 'line-width': larg(l[0] + 1, l[1] + 2, l[2] + 3) } },
      { ...base, id, paint: { 'line-color': cor, 'line-width': larg(...l) } },
    ]
  }
  const nomeRua = (id: string, kinds: string[], minzoom: number, tam: number): StyleSpecification['layers'][number] => ({
    id, type: 'symbol', source: 'base', 'source-layer': 'roads', minzoom, filter: ['in', ['get', 'kind'], ['literal', kinds]],
    layout: { 'symbol-placement': 'line', 'text-field': nome, 'text-font': ['noto-regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, tam, 18, tam + 3], 'symbol-spacing': 260, 'text-max-angle': 35 },
    paint: { 'text-color': c.texto, 'text-halo-color': c.halo, 'text-halo-width': 1.6 },
  })
  const menores = rua('menor', ['minor_road', 'other'], c.rua, c.beira, [0.6, 5, 20], 12)
  const maiores = rua('avenida', ['major_road'], c.avenida, c.beira, [1.6, 8, 30])
  const estradas = rua('estrada', ['highway'], c.estrada, c.beiraE, [2.4, 10, 34])
  const lojaTexto = { 'text-font': ['noto-medium'], 'text-size': 13, 'text-anchor': 'top' as const, 'text-offset': [0, 0.35] as [number, number], 'text-max-width': 8 }
  return {
    version: 8,
    glyphs: `${location.origin}${RAIZ}fontes-mapa/{fontstack}/{range}.pbf`,
    sources: {
      base: { type: 'vector', url: 'pmtiles://cde', attribution: '© OpenStreetMap' },
      lojas: { type: 'geojson', data: VAZIO, cluster: true, clusterRadius: 46, clusterMaxZoom: 17 },
      minhas: { type: 'geojson', data: VAZIO },
      precisao: { type: 'geojson', data: VAZIO },
      rota: { type: 'geojson', data: VAZIO },
      eu: { type: 'geojson', data: VAZIO },
    },
    layers: [
      { id: 'fundo', type: 'background', paint: { 'background-color': c.terra } },
      { id: 'terra', type: 'fill', source: 'base', 'source-layer': 'earth', paint: { 'fill-color': c.terra } },
      { id: 'verde', type: 'fill', source: 'base', 'source-layer': 'landuse', filter: ['in', ['get', 'kind'], ['literal', ['park', 'forest', 'wood', 'grass', 'golf_course', 'nature_reserve', 'garden', 'pitch', 'cemetery']]], paint: { 'fill-color': c.verde } },
      { id: 'bloco', type: 'fill', source: 'base', 'source-layer': 'landuse', filter: ['in', ['get', 'kind'], ['literal', ['hospital', 'school', 'university', 'industrial', 'pedestrian']]], paint: { 'fill-color': c.bloco } },
      { id: 'agua', type: 'fill', source: 'base', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': c.agua } },
      { id: 'riacho', type: 'line', source: 'base', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': c.agua, 'line-width': larg(0.6, 2, 6) } },
      { id: 'predio', type: 'fill', source: 'base', 'source-layer': 'buildings', minzoom: 14, paint: { 'fill-color': c.predio, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, 1] } },
      { id: 'caminho', type: 'line', source: 'base', 'source-layer': 'roads', minzoom: 15, filter: ['==', ['get', 'kind'], 'path'], paint: { 'line-color': c.beira, 'line-width': larg(0.5, 1.5, 5), 'line-dasharray': [2, 1.5] } },
      menores[0]!, maiores[0]!, estradas[0]!, menores[1]!, maiores[1]!, estradas[1]!,
      { id: 'limite', type: 'line', source: 'base', 'source-layer': 'boundaries', paint: { 'line-color': c.limite, 'line-width': 1.4, 'line-dasharray': [4, 3] } },
      nomeRua('nome-menor', ['minor_road'], 15.5, 11.5),
      nomeRua('nome-maior', ['major_road', 'highway'], 13, 12.5),
      { id: 'nome-agua', type: 'symbol', source: 'base', 'source-layer': 'water', filter: ['has', 'name'], layout: { 'text-field': nome, 'text-font': ['noto-regular'], 'text-size': 13, 'symbol-placement': 'point' }, paint: { 'text-color': c.nomeAgua, 'text-halo-color': c.halo, 'text-halo-width': 1 } },
      { id: 'nome-lugar', type: 'symbol', source: 'base', 'source-layer': 'places', maxzoom: 15.5, filter: ['in', ['get', 'kind'], ['literal', ['locality', 'neighbourhood', 'macrohood']]], layout: { 'text-field': nome, 'text-font': ['noto-medium'], 'text-size': ['match', ['get', 'kind'], 'locality', 17, 13], 'text-max-width': 7 }, paint: { 'text-color': c.texto, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } },
      { id: 'precisao', type: 'fill', source: 'precisao', paint: { 'fill-color': c.azul, 'fill-opacity': 0.14, 'fill-outline-color': c.azul } },
      { id: 'rota-fundo', type: 'line', source: 'rota', paint: { 'line-color': c.halo, 'line-width': 8 } },
      { id: 'rota', type: 'line', source: 'rota', paint: { 'line-color': c.azul, 'line-width': 4, 'line-dasharray': [1.5, 1.2] } },
      { id: 'grupos', type: 'circle', source: 'lojas', filter: ['has', 'point_count'], paint: { 'circle-color': c.grupo, 'circle-opacity': 0.92, 'circle-radius': ['step', ['get', 'point_count'], 15, 10, 18, 50, 22, 200, 27], 'circle-stroke-color': c.halo, 'circle-stroke-width': 2 } },
      { id: 'grupos-n', type: 'symbol', source: 'lojas', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count'], 'text-font': ['noto-medium'], 'text-size': 14, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': c.grupoTxt } },
      { id: 'lojas', type: 'symbol', source: 'lojas', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['concat', 'pino-', ['get', 'cat'], '-normal'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'text-optional': true, 'text-field': ['step', ['zoom'], '', 16.5, ['get', 'nome']], ...lojaTexto }, paint: { 'text-color': c.texto, 'text-halo-color': c.halo, 'text-halo-width': 1.6 } },
      { id: 'minhas', type: 'symbol', source: 'minhas', layout: { 'icon-image': ['concat', 'pino-', ['get', 'cat'], '-', ['get', 'estado']], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'peso'], 'text-optional': true, 'text-field': ['step', ['zoom'], ['case', ['==', ['get', 'estado'], 'escolhida'], ['get', 'nome'], ''], 14.5, ['get', 'nome']], ...lojaTexto }, paint: { 'text-color': c.texto, 'text-halo-color': c.halo, 'text-halo-width': 1.8 } },
      { id: 'precos', type: 'symbol', source: 'minhas', filter: ['!=', ['get', 'preco'], ''], layout: { 'icon-image': 'etiqueta', 'icon-text-fit': 'both', 'icon-text-fit-padding': [1, 3, 1, 2], 'text-field': ['get', 'preco'], 'text-font': ['noto-medium'], 'text-size': 13, 'text-anchor': 'bottom', 'text-offset': ['match', ['get', 'estado'], 'escolhida', ['literal', [0, -4]], 'passar', ['literal', [0, -3.4]], ['literal', [0, -3]]], 'text-max-width': 40, 'icon-overlap': ['step', ['zoom'], 'never', 16.4, 'always'], 'text-overlap': ['step', ['zoom'], 'never', 16.4, 'always'], 'icon-ignore-placement': false }, paint: { 'text-color': '#14213D' } },
      { id: 'eu', type: 'symbol', source: 'eu', layout: { 'icon-image': ['case', ['get', 'temRumo'], 'eu-rumo', 'eu'], 'icon-rotate': ['get', 'rumo'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } },
    ],
  }
}
