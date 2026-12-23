import { expect, test, type Page } from '@playwright/test'

/** Fait croire à l'app qu'elle tourne dans l'APK, version 1.1.0. */
async function openAsApk(page: Page, latest: string) {
  await page.addInitScript(() => {
    const calls: unknown[] = []
    const method = (name: string) => ({ name, rtype: name === 'addListener' ? 'callback' : 'promise' })
    Object.assign(window, {
      calls,
      androidBridge: { postMessage() {} },
      Capacitor: {
        PluginHeaders: [
          { name: 'App', methods: ['addListener', 'removeListener', 'getInfo'].map(method) },
          { name: 'Updater', methods: ['addListener', 'removeListener', 'install'].map(method) },
        ],
        nativeCallback: async () => '1',
        nativePromise: async (plugin: string, name: string, options: unknown) => {
          calls.push([plugin, name, options])
          return name === 'getInfo' ? { version: '1.1.0' } : {}
        },
      },
    })
  })
  await page.route('https://cramy25.github.io/Rebasket/telechargement/version.json', (route) =>
    route.fulfill({ json: { version: latest, apk: `Rebasket-${latest}.apk`, notes: 'Une nouveauté' } }),
  )
  await page.goto('/')
}

test('l’APK propose une version plus récente et l’installe', async ({ page }) => {
  await openAsApk(page, '1.2.0')
  const sheet = page.getByRole('dialog', { name: 'Rebasket 1.2.0 est disponible' })
  await expect(sheet.getByText('Une nouveauté')).toBeVisible()
  await sheet.getByRole('button', { name: 'Mettre à jour' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as any).calls))
    .toContainEqual(['Updater', 'install', { url: 'https://cramy25.github.io/Rebasket/telechargement/Rebasket-1.2.0.apk' }])
})

test('« Plus tard » ne redemande pas, mais la recherche reste possible', async ({ page }) => {
  await openAsApk(page, '1.2.0')
  await page.getByRole('button', { name: 'Plus tard' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Partage' }).click()
  await expect(page.getByRole('heading', { name: 'Version 1.1.0' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Chercher une mise à jour' }).click()
  await expect(page.getByRole('dialog', { name: 'Rebasket 1.2.0 est disponible' })).toBeVisible()
})

test('à jour : rien ne s’affiche', async ({ page }) => {
  await openAsApk(page, '1.1.0')
  await page.getByRole('button', { name: 'Partage' }).click()
  await page.getByRole('button', { name: 'Chercher une mise à jour' }).click()
  await expect(page.getByText('Tu as la dernière version.')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('chaque démarrage cherche une mise à jour, même juste après une recherche', async ({ page }) => {
  await openAsApk(page, '1.1.0')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('courses.update.checked'))).not.toBeNull()
  await openAsApk(page, '1.2.0')
  await expect(page.getByRole('dialog', { name: 'Rebasket 1.2.0 est disponible' })).toBeVisible()
})

test('« Plus tard » repropose la version le lendemain', async ({ page }) => {
  await page.clock.install()
  await openAsApk(page, '1.2.0')
  await page.getByRole('button', { name: 'Plus tard' }).click()
  await page.clock.fastForward('25:00:00')
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Rebasket 1.2.0 est disponible' })).toBeVisible()
})
