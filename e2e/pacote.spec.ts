import { aba, anotar, expect, mapaPronto, preparar, reabrirOffline, test } from './base.ts'

test('perfumes dos prints: entram uma vez, sem mexer no que é meu, e abrem sem rede', async ({ page, context }) => {
  // celular que já usava o app: tem uma Nissei com o Aether anotado por mim
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'French Avenue Aether Extrait 100 ml', preco: '25' })
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').delete('pacotes'); t.oncomplete = () => { r.result.close(); ok() } } }))
  await page.reload()
  await expect(page.getByText(/14 perfumes e \d+ preços entraram/)).toBeVisible()
  await aba(page, 'Produtos')
  await expect(page.locator('.aba .linha-simples')).toHaveCount(14)
  await page.locator('.aba .linha-simples', { hasText: 'Aether' }).click()
  const linhas = page.locator('.linha-preco')
  await expect(linhas).toHaveCount(9)
  await expect(linhas.first()).toContainText('Nissei')
  await expect(linhas.first()).toContainText('Anotado por mim')
  await expect(linhas.nth(1)).toContainText('Compras Paraguai')
  const foto = page.getByRole('button', { name: /^Ver foto: French Avenue Aether/ })
  await foto.click()
  await page.getByRole('button', { name: 'Fechar foto' }).click()
  // apagado por mim não volta
  await page.getByRole('button', { name: 'Apagar produto' }).click()
  const p = await reabrirOffline(context, page, '')
  await mapaPronto(p)
  await aba(p, 'Produtos')
  await expect(p.locator('.aba .linha-simples')).toHaveCount(13)
  // as fotos abrem sem internet, uma por perfume
  await expect.poll(() => p.locator('.aba img.retrato').evaluateAll((l) => new Set((l as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth > 100).map((i) => i.src)).size)).toBe(13)
  await expect(p.locator('.abas .ponto')).toHaveCount(0)
})

test('perfumes dos prints em celular novo: Star Company no mapa, com horário e WhatsApp', async ({ page }) => {
  await preparar(page, true)
  await aba(page, 'Minha lista')
  await expect(page.getByRole('tab', { name: 'Produtos (14)' })).toBeVisible()
  await expect(page.locator('.total .grande')).toContainText('US$ 465,20')
  await expect(page.locator('.ficha', { hasText: 'Star Company' })).toContainText('US$ 204,20') // no empate, a loja com mais coisas

  await page.goto('#/loja/' + encodeURIComponent('cp:star'))
  await expect(page.getByRole('heading', { name: 'Star Company' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/595993085626')
  await expect(page.locator('.linha-preco')).toHaveCount(9)
  await expect(page.getByText(/Vista no Compras Paraguai em 30\/12\/2026/)).toBeAttached()
  await expect(page.getByRole('button', { name: 'Ir até lá' })).toBeEnabled()
})

test('quem já tinha os 12 recebe só os dois novos, e o que apagou não volta', async ({ page }) => {
  await preparar(page, true)
  await page.goto('#/produto/' + encodeURIComponent('cp:khadlaj-island'))
  await page.getByRole('button', { name: 'Apagar produto' }).click()
  // volta ao estado de antes desta leva
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => {
    const t = r.result.transaction(['kv', 'produtos', 'precos', 'minhasLojas'], 'readwrite')
    t.objectStore('kv').put({ chave: 'pacotes', valor: ['perfumes-2026-12-30'] })
    for (const p of ['atmosphere', 'vanilla-porn']) t.objectStore('produtos').delete(`cp:${p}`)
    t.objectStore('precos').delete('cp:vanilla-porn:babilonia')
    for (const l of ['star', 'macedonia', 'alborada']) t.objectStore('precos').delete(`cp:atmosphere:${l}`)
    t.objectStore('minhasLojas').delete('cp:macedonia')
    t.oncomplete = () => { r.result.close(); ok() }
  } }))
  await page.reload()
  await expect(page.getByText('2 perfumes e 4 preços entraram na sua lista')).toBeVisible()
  await aba(page, 'Produtos')
  await expect(page.locator('.aba .linha-simples')).toHaveCount(13)
  await expect(page.locator('.aba .linha-simples', { hasText: 'Khadlaj' })).toHaveCount(0)
  await page.locator('.aba .linha-simples', { hasText: 'Atmosphere' }).click()
  await expect(page.locator('.linha-preco')).toHaveCount(3)
  await expect(page.locator('.linha-preco').first()).toContainText('Star Company')
})
