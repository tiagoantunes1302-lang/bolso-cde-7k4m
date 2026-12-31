import { expect, test as cru, type BrowserContext, type Page } from '@playwright/test'

/** Todo teste falha se aparecer erro no console ou requisição para fora do app. */
export const test = cru.extend<{ vigia: { erros: string[]; fora: string[] } }>({
  vigia: [async ({ context, baseURL }, usar) => {
    const v = { erros: [] as string[], fora: [] as string[] }
    const origem = new URL(baseURL!).origin
    context.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(origem)) v.fora.push(r.url()) })
    context.on('console', (m) => { if (m.type() === 'error') v.erros.push(m.text()) })
    context.on('weberror', (e) => v.erros.push(e.error().message))
    await usar(v)
    expect(v.fora, 'requisição externa').toEqual([])
    expect(v.erros, 'erro no console').toEqual([])
  }, { auto: true }],
})
export { expect }

/** Os testes começam sem os preços que vêm com o app, menos o que testa exatamente isso. */
export async function preparar(page: Page, comPacote = false) {
  await page.goto('')
  await expect(page.getByRole('button', { name: /baixar neste navegador/i })).toBeVisible()
  if (!comPacote) await page.evaluate(() => new Promise<void>((ok, erro) => {
    const r = indexedDB.open('cde-bolso')
    r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put({ chave: 'pacotes', valor: ['perfumes-2026-12-30', 'perfumes-2026-12-31', 'perfumes-2026-12-31-b', 'perfumes-2026-12-31-c', 'perfumes-2026-12-31-d', 'perfumes-2026-12-31-e', 'lojas-2026-12-31'] }); t.oncomplete = () => { r.result.close(); ok() }; t.onerror = () => erro(t.error) }
    r.onerror = () => erro(r.error)
  }))
  await page.getByRole('button', { name: /baixar neste navegador/i }).click()
  await expect(page.getByRole('heading', { name: 'Pronto para usar sem internet' })).toBeVisible({ timeout: 45_000 })
  await page.getByRole('button', { name: 'Abrir o mapa' }).click()
  await mapaPronto(page)
}
export async function mapaPronto(page: Page) {
  await expect(page.locator('.mapa[data-pronto=true]')).toBeAttached({ timeout: 20_000 })
}
/** Fecha o app e abre de novo, sem rede. */
export async function reabrirOffline(context: BrowserContext, page: Page, caminho = ''): Promise<Page> {
  await page.waitForTimeout(300)
  await context.setOffline(true)
  await page.close()
  const nova = await context.newPage()
  await nova.goto(caminho)
  return nova
}
export async function anotar(page: Page, o: { loja: string; produto: string; preco: string; moeda?: string; foto?: { name: string; mimeType: string; buffer: Buffer } }) {
  await page.locator('.abas .anotar-ja').click()
  await page.locator('.escolha').click()
  await page.getByPlaceholder('Nome da loja').fill(o.loja)
  await page.locator('.lista .linha-simples').filter({ hasText: o.loja }).first().click()
  await page.getByLabel('Produto', { exact: true }).fill(o.produto)
  if (o.moeda) await page.getByRole('radio', { name: o.moeda }).click()
  await page.getByLabel('Preço', { exact: true }).fill(o.preco)
  if (o.foto) {
    await page.getByRole('button', { name: /Foto, variação/ }).click()
    await page.locator('.campo-foto input[type=file]').setInputFiles(o.foto)
    await expect(page.getByAltText('Foto da etiqueta')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { name: 'Preço anotado' })).toBeVisible()
  await page.getByRole('button', { name: 'Pronto' }).click()
}
export const aba = (page: Page, n: string) => page.locator('.abas button', { hasText: n }).click()

/** Pixels do mapa de verdade: conta cores diferentes na tela. */
export async function coresDoMapa(page: Page): Promise<number> {
  await page.waitForTimeout(1500)
  const b = await page.locator('.mapa').screenshot()
  return page.evaluate(async (b64) => {
    const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode()
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height
    const g = c.getContext('2d')!; g.drawImage(i, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    const s = new Set<number>(); for (let k = 0; k < d.length; k += 4) s.add((d[k]! << 16) | (d[k + 1]! << 8) | d[k + 2]!)
    return s.size
  }, b.toString('base64'))
}
