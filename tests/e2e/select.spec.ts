import { expect, test, type Page } from '@playwright/test'

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}

test('supprimer plusieurs produits à la fois, puis annuler', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Produits' }).click()
  const rows = page.locator('.group .row')
  await expect(rows).toHaveCount(20)
  await shot(page, 'choix-avant')

  await page.getByRole('button', { name: 'Sélectionner pour supprimer' }).click()
  await expect(page.getByRole('button', { name: 'Supprimer', exact: true })).toBeDisabled()
  await page.locator('label.check', { hasText: 'Lait' }).click()
  await page.locator('label.check', { hasText: 'Riz' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2 produits choisis')
  await shot(page, 'choix')
  await page.getByRole('button', { name: 'Supprimer 2 produits' }).click()
  await expect(rows).toHaveCount(18)
  await shot(page, 'choix-apres')
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(rows).toHaveCount(20)

  await page.getByRole('button', { name: 'Sélectionner pour supprimer' }).click()
  await page.getByRole('button', { name: 'Tout sélectionner' }).click()
  await expect(page.getByRole('button', { name: 'Supprimer 20 produits' })).toBeVisible()
  // Un filtre cache des produits : ils ne partent pas avec les autres.
  await page.getByRole('button', { name: 'On a aimé' }).click()
  await expect(page.getByRole('button', { name: 'Supprimer', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Quitter la sélection' }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
})

test('un appui long sur un produit le sélectionne', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Produits' }).click()
  const milk = page.locator('.open', { hasText: 'Lait' })
  await milk.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const box = (await milk.boundingBox())!
  const touchPoints = [{ x: box.x + 60, y: box.y + 20 }]
  const finger = await page.context().newCDPSession(page)
  // Un appui court ouvre la fiche, comme avant.
  await milk.tap()
  await page.getByRole('dialog', { name: 'Lait' }).getByRole('button', { name: 'Fermer' }).click()
  await page.waitForTimeout(700)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tous nos produits')

  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 produit choisi')
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  // Lever le doigt ne décoche pas le produit et n'ouvre pas sa fiche.
  await page.waitForTimeout(300)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1 produit choisi')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Supprimer 1 produit' }).click()
  await expect(page.locator('.group .row')).toHaveCount(19)
})
