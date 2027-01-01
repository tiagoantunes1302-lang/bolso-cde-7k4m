import { aba, anotar, expect, mapaPronto, preparar, reabrirOffline, test } from './base.ts'

test('perfumes dos prints: entram uma vez, sem mexer no que é meu, e abrem sem rede', async ({ page, context }) => {
  // celular que já usava o app: tem uma Nissei com o Aether anotado por mim
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'French Avenue Aether Extrait 100 ml', preco: '25' })
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').delete('pacotes'); t.oncomplete = () => { r.result.close(); ok() } } }))
  await page.reload()
  await expect(page.getByText(/22 perfumes e \d+ preços entraram/)).toBeVisible()
  await aba(page, 'Produtos')
  await expect(page.locator('.aba .linha-simples')).toHaveCount(22)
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
  await expect(p.locator('.aba .linha-simples')).toHaveCount(21)
  // as fotos abrem sem internet, uma por perfume
  await expect.poll(() => p.locator('.aba img.retrato:not(.mini)').evaluateAll((l) => new Set((l as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth > 100).map((i) => i.src)).size)).toBe(21)
  await expect(p.locator('.abas .ponto')).toHaveCount(0)
  // os originais também: Drunk Lovers ao lado dos três inspirados nele
  await p.getByRole('tab', { name: 'Inspirados em' }).click()
  const drunk = p.locator('.grupo', { hasText: 'Drunk Lovers' })
  await expect(drunk.locator('.par')).toHaveCount(4)
  await expect(drunk).toContainText('Star Company')
  await expect.poll(() => p.locator('.grupo .par.original img').evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth > 100).length)).toBe(16)
  await drunk.getByRole('button', { name: /Mahd EDP/ }).first().click()
  await expect(p.getByRole('heading', { name: 'Inspirado em Drunk Lovers' })).toBeVisible()
})

test('perfumes dos prints em celular novo: Star Company no mapa, com horário e WhatsApp', async ({ page }) => {
  await preparar(page, true)
  await aba(page, 'Minha lista')
  await expect(page.getByRole('tab', { name: 'Produtos (22)' })).toBeVisible()
  await expect(page.locator('.total .grande')).toContainText('US$ 750,39')
  await expect(page.locator('.ficha', { hasText: 'Star Company' })).toContainText('US$ 358,50') // no empate, a loja com mais coisas

  // no mapa e na lista de lojas, a foto do perfume no lugar da fachadinha
  await aba(page, 'Mapa')
  await page.getByPlaceholder('Loja, categoria ou produto').fill('the kingdom')
  const daLoja = page.locator('.linha-loja img.da-loja')
  await expect(daLoja).toHaveCount(5)
  await expect.poll(() => daLoja.evaluateAll((l) => (l as HTMLImageElement[]).every((i) => i.naturalWidth > 100 && i.src.includes('kingdom')))).toBe(true)

  // só as lojas com o menor preço de cada perfume, a que tem mais primeiro
  await page.getByPlaceholder('Loja, categoria ou produto').fill('')
  await page.getByRole('button', { name: 'Mais barato' }).click()
  // cada perfume com a loja onde ir
  await expect(page.getByRole('heading', { name: 'Onde comprar mais barato' })).toBeVisible()
  await expect(page.locator('.onde-ir > li')).toHaveCount(22)
  const rayhaan = page.locator('.onde-ir > li', { hasText: 'Rayhaan Elixir' })
  await expect(rayhaan).toContainText('Star Company')
  await expect(rayhaan).toContainText('loja 2017')
  await expect(rayhaan).toContainText('16,80')
  await expect(page.locator('.onde-ir > li', { hasText: 'Supremacy' }).locator('.empate')).toContainText('Total Shop')
  await page.getByRole('tab', { name: 'Por loja' }).click()
  await expect(page.getByRole('heading', { name: /lojas com o menor preço/ })).toBeVisible()
  const primeira = page.locator('.linha-loja').first()
  await expect(primeira).toContainText('Star Company')
  await expect(primeira.locator('.motivo')).toHaveCount(11)
  await expect(page.locator('.linha-loja', { hasText: 'Mega Eletrônicos' }).locator('.motivo')).toHaveCount(3) // empate também vale
  await page.getByRole('button', { name: 'Mais barato' }).click()

  // só o que tem nas primeiras lojas da viagem
  await aba(page, 'Produtos')
  await page.getByRole('button', { name: /^Star Company/ }).click()
  await expect(page.locator('.aba .linha-simples')).toHaveCount(14)
  await page.getByRole('button', { name: /^Star Company/ }).click()
  await page.getByRole('button', { name: /^Amadeus/ }).click()
  await expect(page.locator('.aba .linha-simples')).toHaveCount(1)
  await expect(page.locator('.aba .linha-simples')).toContainText('falta ver o preço')
  await page.getByRole('button', { name: 'Ver todos' }).click()
  await expect(page.locator('.aba .linha-simples')).toHaveCount(22)

  await page.goto('#/loja/' + encodeURIComponent('cp:star'))
  await expect(page.getByRole('heading', { name: 'Star Company' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/595993085626')
  await expect(page.locator('.linha-preco')).toHaveCount(14)
  await expect(page.getByText(/Vista no Compras Paraguai em 30\/12\/2026/)).toBeAttached()
  await expect(page.getByRole('button', { name: 'Ir até lá' })).toBeEnabled()
})

test('quem já tinha os 12 recebe só os novos, e o que apagou não volta', async ({ page }) => {
  await preparar(page, true)
  await page.goto('#/produto/' + encodeURIComponent('cp:khadlaj-island'))
  await page.getByRole('button', { name: 'Apagar produto' }).click()
  // volta ao estado de antes desta leva
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => {
    const t = r.result.transaction(['kv', 'produtos', 'precos', 'minhasLojas'], 'readwrite')
    t.objectStore('kv').put({ chave: 'pacotes', valor: ['perfumes-2026-12-30'] })
    for (const p of ['atmosphere', 'vanilla-porn', 'mahd-edp', 'mahd-extrait', 'faris', 'belgravia', 'kingdom', 'turathi-blue', 'terra', 'cdn-elite']) t.objectStore('produtos').delete(`cp:${p}`)
    for (const p of ['vanilla-porn:babilonia', 'mahd-extrait:atacado', 'mahd-edp:star', 'mahd-edp:atacado', 'mahd-edp:genove', 'mahd-edp:genove:atacado', 'faris:prime', 'faris:star', 'faris:atacado', 'belgravia:star', 'belgravia:mega', 'belgravia:genz', 'belgravia:ponto', 'belgravia:nissei', 'kingdom:star', 'kingdom:alborada', 'kingdom:atlantico', 'kingdom:madrid', 'kingdom:ponto', 'turathi-blue:elegancia', 'turathi-blue:prime', 'turathi-blue:asm', 'turathi-blue:go', 'terra:mega', 'terra:megaeletro', 'terra:epic', 'terra:china', 'terra:lg', 'cdn-elite:star', 'cdn-elite:genz', 'cdn-elite:ponto', 'cdn-elite:cell']) t.objectStore('precos').delete(`cp:${p}`)
    for (const l of ['star', 'macedonia', 'alborada']) t.objectStore('precos').delete(`cp:atmosphere:${l}`)
    t.objectStore('minhasLojas').delete('cp:macedonia')
    t.oncomplete = () => { r.result.close(); ok() }
  } }))
  await page.reload()
  await expect(page.getByText('10 perfumes e 35 preços entraram na sua lista')).toBeVisible()
  await aba(page, 'Produtos')
  await expect(page.locator('.aba .linha-simples')).toHaveCount(21)
  await expect(page.locator('.aba .linha-simples', { hasText: 'Khadlaj' })).toHaveCount(0)
  await page.locator('.aba .linha-simples', { hasText: 'Atmosphere' }).click()
  await expect(page.locator('.linha-preco')).toHaveCount(3)
  await expect(page.locator('.linha-preco').first()).toContainText('Star Company')
})
