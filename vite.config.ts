import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// No Cloudflare (WORKERS_CI) o app mora na raiz. No GitHub Pages, em /nome-do-repositorio/.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'cde-bolso'
const base = process.env.WORKERS_CI ? '/' : `/${repo}/`
const mapa = readFileSync('public/dados/mapa.pmtiles')
const lojas = JSON.parse(readFileSync('public/dados/lojas.json', 'utf8'))

export default defineConfig({
  base,
  define: {
    __MAPA__: JSON.stringify({ versao: createHash('sha1').update(mapa).digest('hex').slice(0, 10), bytes: mapa.length }),
    __LOJAS__: JSON.stringify(lojas.versao),
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: base, start_url: base, scope: base, lang: 'pt-BR', dir: 'ltr',
        name: 'Bolso CDE', short_name: 'Bolso CDE', description: 'Lojas e preços de Ciudad del Este, sem internet.',
        display: 'standalone', orientation: 'portrait', background_color: '#12265C', theme_color: '#12265C',
        icons: [
          { src: 'icones/192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        share_target: { action: base, method: 'GET', params: { title: 'titulo', text: 'texto', url: 'link' } },
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,png,webp,svg,json}'],
        maximumFileSizeToCacheInBytes: 6e6,
        navigateFallback: `${base}index.html`,
        ignoreURLParametersMatching: [/^titulo$/, /^texto$/, /^link$/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
} as import('vite').UserConfig)
