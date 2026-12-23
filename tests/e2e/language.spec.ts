import { expect, test, type Page } from '@playwright/test'

const shot = (page: Page, name: string) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
const overflow = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('main, nav button, dialog[open], .actions, .pair, .filters button, h1, h2, .primary')]
    .filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.outerHTML.slice(0, 90)))

test('changer de langue sur ce téléphone, sans toucher aux produits', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.getByRole('button', { name: 'Partage' }).click()
  await page.getByRole('button', { name: 'Polski' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Udostępnianie i działy')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl')

  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 do kupienia')
  await expect(page.getByRole('heading', { name: 'Nabiał' })).toBeVisible()
  await expect(page.getByLabel('Lait w koszyku')).toBeAttached()

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 do kupienia')

  // Renommer un rayon ne fige pas la langue des autres.
  await page.getByRole('button', { name: 'Udostępnij' }).click()
  await page.getByLabel('Nazwa działu Napoje').fill('Piwnica')
  await page.getByLabel('Nazwa działu Napoje').blur()
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByLabel('Name of the aisle Piwnica')).toHaveValue('Piwnica')
  await expect(page.getByLabel('Name of the aisle Bakery')).toHaveValue('Bakery')
})

for (const [locale, start, tabs, count] of [
  ['pl-PL', 'Zacznij od 20 popularnych produktów', ['Stałe', 'Produkty', 'Udostępnij', 'Lista'], '20 do kupienia'],
  ['en-GB', 'Start with 20 everyday products', ['Weekly', 'Products', 'Sharing', 'List'], '20 to get'],
] as const) {
  test.describe(locale, () => {
    test.use({ locale, viewport: { width: 360, height: 740 } })
    test('suit la langue du téléphone, et tout tient sur un petit écran', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('button', { name: start }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(count)
      for (const tab of tabs) {
        await page.getByRole('navigation').getByRole('button', { name: tab, exact: true }).click()
        expect(await overflow(page)).toEqual([])
        await shot(page, `${locale}-${tab}`)
      }
      await page.locator('.more').first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await overflow(page)).toEqual([])
      const sheet = await page.locator('.sheet-body').evaluate((el) => [el.scrollHeight, el.clientHeight])
      console.log(locale, 'fiche', sheet)
      await shot(page, `${locale}-fiche`)
    })
  })
}
