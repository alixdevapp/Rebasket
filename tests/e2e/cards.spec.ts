import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'

prepareZXingModule({ overrides: { wasmBinary: readFileSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm').buffer as ArrayBuffer } })
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const add = async (page: Page, name: string) => {
  await page.getByLabel('Ajouter un produit').fill(name)
  await page.getByLabel('Ajouter un produit').press('Enter')
}
/** Ce que lirait la caisse sur l'écran du téléphone. */
const readScreen = async (page: Page) => (await readBarcodes(new Uint8Array(await page.screenshot()))).map((c) => `${c.format} ${c.text}`)

test('scanner un paquet vide remet le produit dans la liste, puis on passe au suivant', async ({ page }) => {
  await page.addInitScript(() => {
    const product = { id: 'pate', name: 'Pâte à tartiner', barcode: '3017620422003', brand: 'Nutella', image: '', sectionId: 'epicerie-sucree', qty: '', shop: '', rating: 4, comment: 'Trop bon', inBase: false, inList: false, checked: false, buys: 1 }
    if (!localStorage.getItem('courses.data')) localStorage.setItem('courses.data', JSON.stringify({ sections: [{ id: 'epicerie-sucree', name: 'Épicerie sucrée' }], products: [product] }))
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('La liste est vide')
  await page.getByRole('button', { name: 'Scanner', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Scanner un produit' })
  await expect(sheet.getByText('Trop bon')).toBeVisible({ timeout: 15_000 })
  await shot(page, 'scan-connu')
  await sheet.getByRole('button', { name: 'Ajouter à la liste' }).click()
  await expect(sheet.getByText('Pâte à tartiner ajouté. Tu peux scanner le suivant.')).toBeVisible()
  await expect(sheet.getByText('Place le code-barres dans le cadre')).toBeVisible({ timeout: 15_000 })
  // Le même paquet est encore devant l'appareil photo : il ne revient pas tout seul.
  await page.waitForTimeout(1500)
  await expect(sheet.getByText('Place le code-barres dans le cadre')).toBeVisible()
  await shot(page, 'scan-suivant')

  await sheet.getByLabel('Numéro du code-barres').fill('3017620422003')
  await sheet.getByRole('button', { name: 'Chercher ce numéro' }).click()
  await expect(sheet.getByRole('button', { name: 'Scanner un autre produit' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Fermer' }).click()
  await expect(page.getByLabel('Pâte à tartiner dans le caddie')).toBeAttached()
})

test('les cartes de fidélité se scannent, se tapent, et se lisent à l’écran', async ({ page }) => {
  await page.goto('/')
  await add(page, 'Lait')
  await page.getByRole('button', { name: 'Cartes de fidélité' }).click()
  const sheet = page.locator('dialog.sheet')
  await expect(sheet.getByLabel('Numéro de la carte')).toHaveValue('3017620422003', { timeout: 15_000 })
  await sheet.getByLabel('Magasin de la carte').fill('Lidl')
  await shot(page, 'carte-nouvelle')
  await sheet.getByRole('button', { name: 'Enregistrer la carte' }).click()
  await expect(sheet.getByAltText('Code de la carte Lidl')).toBeVisible()
  await expect.poll(() => readScreen(page)).toEqual(['EAN13 3017620422003'])
  await shot(page, 'carte-ean')

  await sheet.getByRole('button', { name: 'Ajouter une carte' }).click()
  await sheet.getByLabel('Magasin de la carte').fill('Otera')
  await sheet.getByLabel('Numéro de la carte').fill('OT-552 81')
  await sheet.getByRole('button', { name: 'Enregistrer la carte' }).click()
  await expect(sheet.getByAltText('Code de la carte Otera')).toBeVisible()
  await expect.poll(() => readScreen(page)).toEqual(['Code128 OT-552 81'])
  await sheet.getByRole('button', { name: 'Fermer' }).click()

  // Elles restent après un redémarrage, et s'ouvrent aussi depuis le mode magasin.
  await page.evaluate(() => {
    const cards = JSON.parse(localStorage.getItem('courses.cards')!)
    localStorage.setItem('courses.cards', JSON.stringify([...cards, { id: 'q', name: 'Auchan', code: 'https://exemple.fr/c/42', format: 'qr_code' }]))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Mode magasin' }).click()
  const store = page.getByRole('dialog', { name: 'Mode magasin' })
  await shot(page, 'carte-magasin')
  await store.getByRole('button', { name: 'Cartes de fidélité' }).click()
  await shot(page, 'carte-liste')
  await sheet.getByRole('button', { name: 'Auchan' }).click()
  await expect.poll(() => readScreen(page)).toEqual(['QRCode https://exemple.fr/c/42'])
  await shot(page, 'carte-qr')
  await sheet.getByRole('button', { name: 'Supprimer la carte' }).click()
  await sheet.getByRole('button', { name: 'Oui, supprimer' }).click()
  await expect(sheet.getByRole('listitem')).toHaveCount(2)
  await sheet.getByRole('button', { name: 'Fermer' }).click()
  await expect(store.getByRole('button', { name: /Lait/ }).first()).toBeVisible()
})
