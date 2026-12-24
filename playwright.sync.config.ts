import { defineConfig, devices } from '@playwright/test'

/** Deux téléphones contre l'émulateur Firebase. À lancer avec `npm run test:sync`. */
export default defineConfig({
  testDir: 'tests/sync',
  use: {
    ...devices['Pixel 7'],
    locale: 'fr-FR',
    baseURL: 'http://127.0.0.1:4174',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npx vite build --outDir /tmp/courses-sync --emptyOutDir && npx vite preview --bypass-lock --outDir /tmp/courses-sync --host 127.0.0.1 --port 4174',
    env: { VITE_EMULATORS: '1' },
    url: 'http://127.0.0.1:4174',
  },
})
