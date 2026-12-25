import { expect, test, type Page } from '@playwright/test'
import { pretendApk } from '../apk'

async function openAsApk(page: Page, latest: string) {
  await pretendApk(page)
  await page.route('https://alixdevapp.github.io/Rebasket/telechargement/version.json', (route) =>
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
    .toContainEqual(['Updater', 'install', { url: 'https://alixdevapp.github.io/Rebasket/telechargement/Rebasket-1.2.0.apk' }])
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

test('l’APK garde ses données même si Android l’arrête avant l’écriture du navigateur interne', async ({ page }) => {
  // Une version d'avant a laissé un profil : il est repris au premier démarrage.
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('courses.profile', '{"name":"Alex","avatar":"🍓"}'))
  const preferences = await pretendApk(page)
  await page.reload()
  await page.getByLabel('Ajouter un produit').fill('Mangue')
  await page.getByLabel('Ajouter un produit').press('Enter')
  await expect(page.getByLabel('Mangue dans le caddie')).toBeAttached()
  await expect.poll(() => preferences.get('courses.data') ?? '').toContain('Mangue')

  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByLabel('Mangue dans le caddie')).toBeAttached()
  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  await expect(page.getByText('Alex (toi)')).toBeVisible()
})

test('l’APK donne au widget ce qu’il reste à prendre, et active les notifications', async ({ page }) => {
  await pretendApk(page)
  await page.goto('/')
  for (const text of ['Lait', '5 bananes']) {
    await page.getByLabel('Ajouter un produit').fill(text)
    await page.getByLabel('Ajouter un produit').press('Enter')
  }
  const items = () => page.evaluate(() => {
    const updates = (window as any).calls.filter((c: any) => c[0] === 'Watch' && c[1] === 'update')
    return updates.at(-1)[2].current.items.map((i: any) => `${i.name} ${i.qty}`.trim())
  })
  await expect.poll(items).toEqual(['Bananes 5', 'Lait'])
  await page.getByLabel('Lait dans le caddie').check({ force: true })
  await expect.poll(items).toEqual(['Bananes 5'])

  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  const bell = page.getByRole('switch', { name: 'Me prévenir' })
  await expect(bell).not.toBeChecked()
  await bell.click({ force: true })
  await expect(bell).toBeChecked()
  if (process.env.SHOTS) await page.locator('.card', { hasText: 'Notifications' }).screenshot({ path: `${process.env.SHOTS}/notifications.png` })
  await bell.click({ force: true })
  await expect(bell).not.toBeChecked()
})
