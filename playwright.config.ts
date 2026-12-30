import { defineConfig } from '@playwright/test'
// E2E_URL testa um endereço já publicado; sem ela, testa a versão construída neste computador.
const url = process.env.E2E_URL ?? 'http://localhost:4173/cde-bolso/'
const comum = { hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }
export default defineConfig({
  testDir: 'e2e', timeout: 60_000, fullyParallel: true, workers: 4, reporter: 'list',
  use: { baseURL: url, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'], geolocation: { latitude: -25.5106, longitude: -54.6098, accuracy: 12 }, trace: 'off' },
  projects: [
    { name: '390x844', use: { ...comum, viewport: { width: 390, height: 844 } } },
    { name: '360x740', use: { ...comum, viewport: { width: 360, height: 740 } } },
  ],
  webServer: process.env.E2E_URL ? undefined : { command: 'npm run preview', url, reuseExistingServer: true },
})
