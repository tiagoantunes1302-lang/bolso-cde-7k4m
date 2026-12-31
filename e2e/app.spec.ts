import { readFile } from 'node:fs/promises'
import { aba, anotar, coresDoMapa, expect, mapaPronto, preparar, reabrirOffline, test } from './base.ts'

async function foto(page: import('@playwright/test').Page) {
  const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d')!; g.fillStyle = '#c33'; g.fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg').split(',')[1]! })
  return { name: 'etiqueta.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') }
}

test('1 e 2: baixa tudo; sem rede, reabre com mapa, lojas e posição', async ({ page, context }) => {
  await preparar(page)
  const p = await reabrirOffline(context, page)
  await mapaPronto(p)
  await expect(p.getByRole('heading', { name: 'Mais perto de você' })).toBeVisible()
  await expect(p.locator('.lista .linha-loja').first()).toContainText(/\d+ m/)
  expect(await coresDoMapa(p)).toBeGreaterThan(120)
  await p.getByRole('button', { name: 'Ajustes' }).click()
  await expect(p.getByText('falta baixar')).toHaveCount(0)
  await expect(p.getByText(/pronto, 1363 lojas/)).toBeVisible()
  await expect(p.getByText(/colaboradores do OpenStreetMap/)).toBeVisible()
})

test('3: preço com foto, sem rede, continua lá depois de reabrir', async ({ page, context }) => {
  await preparar(page)
  const f = await foto(page)
  await context.setOffline(true)
  await anotar(page, { loja: 'Nissei', produto: 'iPhone 17 256GB', preco: '1.099,50', foto: f })
  const p = await reabrirOffline(context, page, '#/produtos')
  await p.getByText('iPhone 17 256GB').click()
  await p.locator('.cara').click()
  await expect(p.locator('.etiqueta').first()).toHaveText('US$ 1.099,50')
  const img = p.getByAltText('Etiqueta de Nissei')
  await expect(img).toBeVisible()
  expect(await img.evaluate((i: HTMLImageElement) => Math.max(i.naturalWidth, i.naturalHeight))).toBe(1280)
})

test('4: três lojas, três moedas, do menor para o maior; histórico', async ({ page }) => {
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'JBL Flip 6', preco: '100', moeda: 'US$' })
  await anotar(page, { loja: 'Monalisa', produto: 'jbl flip 6', preco: '510', moeda: 'R$' }) // ~89,8
  await anotar(page, { loja: 'Casa China', produto: 'JBL FLIP 6', preco: '580.000', moeda: 'G$' }) // ~93,8
  await aba(page, 'Produtos')
  await expect(page.locator('.aba .lista > li')).toHaveCount(1)
  await expect(page.locator('.aba .lista > li')).toContainText('Monalisa')
  await expect(page.locator('.aba .lista > li')).toContainText('menor de 3 lojas')
  await page.locator('.aba .linha-simples').click()
  await expect(page.locator('.linha-preco .cara .corpo > strong')).toHaveText(['Monalisa', 'Casa China', 'Nissei'])
  // muda o preço da Nissei para o menor
  await page.locator('.cara', { hasText: 'Nissei' }).click()
  await page.getByRole('button', { name: 'Mudar', exact: true }).click()
  await page.getByLabel('Preço', { exact: true }).fill('80')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('.linha-preco .cara .corpo > strong')).toHaveText(['Nissei', 'Monalisa', 'Casa China'])
  await page.locator('.cara', { hasText: 'Nissei' }).click()
  await expect(page.getByText(/Antes: US\$ 100/)).toBeVisible()
  // apagar e desfazer
  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  await expect(page.locator('.linha-preco')).toHaveCount(2)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.locator('.linha-preco')).toHaveCount(3)
})

test('5: andar muda distância, ordem e a linha até a loja', async ({ page, context }) => {
  await preparar(page)
  const primeira = page.locator('.lista .linha-loja').first()
  const antes = await primeira.innerText()
  await context.setGeolocation({ latitude: -25.5131, longitude: -54.6061, accuracy: 10 })
  await expect(primeira).not.toHaveText(antes)
  await expect(primeira).toContainText('Shopping Paris')
  await page.getByLabel('Buscar loja').fill('monaliza')
  await page.locator('.linha-loja', { hasText: 'Monalisa' }).click()
  await page.getByRole('button', { name: 'Ir até lá' }).click()
  await expect(page.locator('.metros')).toHaveText(/\d{3} m/)
  await expect(page.getByText('Linha reta, não é rota.')).toBeVisible()
  const m = await page.locator('.metros').innerText()
  await context.setGeolocation({ latitude: -25.5102, longitude: -54.6103, accuracy: 10 })
  await expect(page.locator('.metros')).not.toHaveText(m)
  await expect(page.getByText(/noroeste|norte|oeste/)).toBeVisible()
})

test('6: loja sem local, várias no mesmo ponto', async ({ page, context }) => {
  await context.setGeolocation({ latitude: -23.55, longitude: -46.63, accuracy: 20 })
  await preparar(page)
  await expect(page.getByText(/Você está longe de Ciudad del Este/)).toBeVisible()
  await aba(page, 'Minha lista')
  await page.getByLabel('Cole um link').fill('https://www.comprasparaguai.com.br/lojas/loja-que-nao-existe-no-mapa/')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await expect(page.getByText('Loja não identificada na lista')).toBeVisible()
  await page.getByText('Cadastrar esta loja').click()
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await aba(page, 'Minha lista')
  await page.getByRole('tab', { name: /Lojas/ }).click()
  await expect(page.getByText('Sem local confirmado')).toBeVisible()
  await page.locator('.parada .linha-simples').click()
  await page.getByRole('button', { name: 'Marcar no mapa' }).click()
  await page.getByRole('button', { name: 'Salvar este local' }).click()
  await expect(page.getByText('Local salvo')).toBeVisible()
  await expect(page.locator('.rolagem').getByText('Sem local confirmado')).toHaveCount(0)
  // lista de um ponto com várias lojas
  await page.goto('#/ponto/' + encodeURIComponent('osm:node/4539719073|osm:node/4539731012|osm:way/501009543'))
  await expect(page.getByRole('heading', { name: '3 lojas neste ponto' })).toBeVisible()
})

test('6: tocar num grupo de lojas aproxima ou abre a lista', async ({ page }) => {
  await preparar(page)
  await page.waitForTimeout(1500)
  const antes = await page.locator('.mapa').screenshot()
  const { width } = page.viewportSize()!
  // varre o miolo do mapa: o primeiro acerto num grupo aproxima; depois, o toque cai numa loja
  for (let y = 180; y < 560 && !/#\/(loja|ponto)\//.test(page.url()); y += 28)
    for (let x = 30; x < width - 30 && !/#\/(loja|ponto)\//.test(page.url()); x += 34) { await page.touchscreen.tap(x, y); await page.waitForTimeout(60) }
  expect(antes.equals(await page.locator('.mapa').screenshot())).toBe(false)
  expect(page.url()).toMatch(/#\/(loja|ponto)\//)
})

test('6: localização negada', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions: [] })
  const page = await c.newPage()
  await page.addInitScript(() => { navigator.geolocation.watchPosition = (_ok, erro) => { setTimeout(() => erro?.({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: '' } as GeolocationPositionError), 50); return 1 } })
  await preparar(page)
  await expect(page.getByText(/Local bloqueado/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Perto do centro do mapa' })).toBeVisible()
  await c.close()
})

test('7: backup, apagar tudo, importar e voltar igual', async ({ page, browser, baseURL }) => {
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'Perfume Asad', preco: '29,9', foto: await foto(page) })
  await anotar(page, { loja: 'Monalisa', produto: 'Perfume Asad', preco: '31' })
  const tudo = (p: typeof page) => p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => ok(r.result) })
    const ler = (t: string) => new Promise<unknown[]>((ok) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result) })
    const fotos = (await ler('fotos')) as { id: string; blob: Blob }[]
    const s = { produtos: await ler('produtos'), precos: await ler('precos'), minhas: await ler('minhasLojas'), fotos: await Promise.all(fotos.map(async (f) => [f.id, f.blob.type, [...new Uint8Array(await crypto.subtle.digest('SHA-1', await f.blob.arrayBuffer()))]])) }
    db.close()
    return s
  })
  const antes = await tudo(page)
  await aba(page, 'Mapa')
  await page.getByRole('button', { name: 'Ajustes' }).click()
  const [arq] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar backup' }).click()])
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /CSV/ }).click()])
  expect(await readFile(await csv.path(), 'utf8')).toContain('Perfume Asad;;Monalisa;31,00;USD')
  // outro navegador, vazio: é o mesmo que apagar tudo
  const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, permissions: ['geolocation'] })
  const p2 = await c.newPage()
  await preparar(p2)
  expect((await tudo(p2)).precos).toEqual([])
  await p2.getByRole('button', { name: 'Ajustes' }).click()
  await p2.locator('input[type=file]').setInputFiles(await arq.path())
  await expect(p2.getByText('Voltaram 1 produtos, 2 preços e 1 fotos')).toBeVisible()
  expect(await tudo(p2)).toEqual(antes)
  await c.close()
})

test('8: lojas novas não mexem nas minhas anotações', async ({ page }) => {
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'Drone', preco: '400' })
  await page.goto('#/loja/' + encodeURIComponent('osm:node/4539719073'))
  await page.getByLabel('Observação').fill('2º andar, no fundo')
  await page.waitForTimeout(600)
  // marca a base guardada como velha: ao abrir, o app troca tudo pela nova
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => ok(r.result) })
    await new Promise((ok) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ chave: 'versaoLojas', valor: 'velha' }); t.oncomplete = ok })
    db.close()
  })
  await page.reload()
  await expect(page.getByLabel('Observação')).toHaveValue('2º andar, no fundo')
  await expect(page.locator('.linha-preco')).toContainText('Drone')
  await expect.poll(() => page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('cde-bolso'); r.onsuccess = () => ok(r.result) })
    const v = await new Promise<{ valor: string }>((ok) => { const r = db.transaction('kv').objectStore('kv').get('versaoLojas'); r.onsuccess = () => ok(r.result) })
    db.close()
    return v.valor
  })).not.toBe('velha')
  await expect(page.locator('.linha-preco')).toContainText('Drone')
})

test('10: os três tipos de link, guardados e achados sem rede', async ({ page, context }) => {
  await preparar(page)
  await context.setOffline(true)
  const campo = page.getByLabel('Cole um link')
  await aba(page, 'Minha lista')
  await campo.fill('https://www.comprasparaguai.com.br/celular-apple-iphone-17-256gb_58123/')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await expect(page.getByLabel('Produto', { exact: true })).toHaveValue('Celular Apple iPhone 17 256GB')
  await page.getByLabel('Preço', { exact: true }).fill('999')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.getByRole('button', { name: 'Pronto' }).click()
  await campo.fill('https://www.comprasparaguai.com.br/perfume-lattafa-asad-100ml__998877/')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await expect(page.getByLabel('Produto', { exact: true })).toHaveValue('Perfume Lattafa Asad 100ml')
  await page.getByRole('button', { name: 'Fechar' }).click()
  await campo.fill('https://www.comprasparaguai.com.br/lojas/nissei/')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await page.getByText('Quero passar em Nissei').first().click()
  const p = await reabrirOffline(context, page, '#/lista')
  await expect(p.locator('.item')).toHaveCount(2)
  await expect(p.locator('.item').first()).toContainText('US$ 999')
  await expect(p.locator('.item').nth(1)).toContainText('falta o preço')
  await p.locator('.item').first().locator('.linha-simples').click()
  await expect(p.getByText('comprasparaguai.com.br/celular-apple-iphone-17-256gb_58123/')).toBeVisible()
  await p.goto('#/lista')
  await p.getByRole('tab', { name: 'Lojas (1)' }).click()
  await expect(p.locator('.parada')).toContainText('Nissei')
})

test('13: três lojas em "quero passar", sem rede, com os produtos', async ({ page, context }) => {
  await preparar(page)
  await anotar(page, { loja: 'Monalisa', produto: 'Vinho Rutini', preco: '18' })
  await aba(page, 'Minha lista')
  await page.getByLabel('Cole um link').fill('Monalisa\nShopping Paris\nJebai Center\nvinho rutini')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await expect(page.locator('.escolha-item')).toHaveCount(3)
  for (const n of ['Monalisa', 'Shopping Paris', 'Jebai Center']) await page.getByText(`Quero passar em ${n}`).first().click()
  await expect(page.locator('.escolha-item')).toHaveCount(0)
  await expect(page.locator('.item')).toHaveCount(1)
  const p = await reabrirOffline(context, page, '#/lista')
  await p.getByRole('tab', { name: 'Lojas (3)' }).click()
  await expect(p.locator('.parada')).toHaveCount(3)
  await expect(p.locator('.parada', { hasText: 'Monalisa' })).toContainText('Vinho Rutini')
  const m = await p.locator('.parada .corpo > strong').allInnerTexts()
  await p.getByRole('button', { name: `Descer ${m[0]}` }).click()
  await expect(p.locator('.parada .corpo > strong').first()).toHaveText(m[1]!)
  await aba(p, 'Mapa')
  await p.getByRole('button', { name: 'Quero passar', exact: true }).click()
  await expect(p.getByRole('heading', { name: '3 lojas' })).toBeVisible()
})

test('rascunho sobrevive a fechar o app no meio', async ({ page, context }) => {
  await preparar(page)
  await page.locator('.anotar-ja').click()
  await page.getByLabel('Produto', { exact: true }).fill('Relógio Casio')
  await page.getByLabel('Preço', { exact: true }).fill('45')
  const p = await reabrirOffline(context, page, '#/anotar')
  await expect(p.getByLabel('Produto', { exact: true })).toHaveValue('Relógio Casio')
  await expect(p.getByLabel('Preço', { exact: true })).toHaveValue('45')
})

test('link compartilhado pelo Android cai na anotação', async ({ page }) => {
  await preparar(page)
  await page.goto('?titulo=Oferta&texto=' + encodeURIComponent('Veja https://www.comprasparaguai.com.br/jbl-flip-6_123/'))
  await expect(page.getByLabel('Produto', { exact: true })).toHaveValue('JBL Flip 6')
  expect(page.url()).not.toContain('texto=')
})

test('anotar cabe na tela com o teclado aberto', async ({ page }) => {
  await preparar(page)
  await page.locator('.anotar-ja').click()
  const v = page.viewportSize()!
  await page.setViewportSize({ width: v.width, height: v.height - 330 })
  for (const l of [page.getByRole('button', { name: 'Salvar' }), page.locator('.escolha'), page.getByLabel('Produto', { exact: true }), page.getByLabel('Preço', { exact: true })]) {
    const b = (await l.boundingBox())!
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.y + b.height).toBeLessThanOrEqual(v.height - 330)
    expect(b.height).toBeGreaterThanOrEqual(48)
  }
})

test('buscar um produto mostra as lojas dele na parte livre do mapa', async ({ page }) => {
  await preparar(page)
  await anotar(page, { loja: 'Nissei', produto: 'iPhone 17', preco: '1049,90' })
  await anotar(page, { loja: 'Shopping Paris', produto: 'iPhone 17', preco: '1029' })
  await aba(page, 'Mapa')
  await page.getByLabel('Buscar loja').fill('iphone')
  await expect(page.getByRole('heading', { name: '2 lojas' })).toBeVisible()
  await page.waitForTimeout(1500)
  const folha = (await page.locator('.folha').boundingBox())!
  const { width } = page.viewportSize()!
  const b = await page.screenshot({ clip: { x: 0, y: 178, width, height: folha.y - 178 }, scale: 'css' })
  const amarelos = await page.evaluate(async (b64) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const g = new OffscreenCanvas(i.width, i.height).getContext('2d')!
    g.drawImage(i, 0, 0)
    const d = g.getImageData(0, 0, i.width, i.height).data
    let n = 0
    for (let k = 0; k < d.length; k += 4) if (d[k]! > 235 && d[k + 1]! > 190 && d[k + 2]! < 70) n++
    return n
  }, b.toString('base64'))
  // na tela estreita as duas ficam tão perto que viram um cartão só, com uma etiqueta
  expect(amarelos, 'etiquetas de preço inteiras').toBeGreaterThan(width < 380 ? 800 : 1800)
})

test('link novo vale mais que o rascunho de outro produto', async ({ page }) => {
  await preparar(page)
  await page.locator('.abas .anotar-ja').click()
  await page.getByLabel('Produto', { exact: true }).fill('Relógio Casio')
  await page.waitForTimeout(400)
  await page.goto('#/lista')
  await page.getByLabel('Cole um link').fill('https://www.comprasparaguai.com.br/perfume-lattafa-asad-100ml__998877/')
  await page.getByRole('button', { name: 'Pôr na lista' }).click()
  await expect(page.getByLabel('Produto', { exact: true })).toHaveValue('Perfume Lattafa Asad 100ml')
})
