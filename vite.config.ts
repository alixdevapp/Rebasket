import preact from '@preact/preset-vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Chemins relatifs : l'app marche à la racine d'un domaine comme sous /liste-courses/.
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2,wasm}'], maximumFileSizeToCacheInBytes: 4_000_000 },
      manifest: {
        name: 'Rebasket',
        short_name: 'Rebasket',
        description: 'La liste de courses de la maison',
        lang: 'fr',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#cfc0ff',
        theme_color: '#f4f0ff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts'] },
})
