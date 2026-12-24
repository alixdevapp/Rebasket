import { expect, test } from '@playwright/test'

test('coller une recette, décocher ce qu’on a, ajouter le reste', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  const field = page.getByLabel('Ajouter un produit')
  await field.fill('Farine 1 kg')
  await field.press('Enter')

  // Collée dans le champ d'ajout, la recette ouvre sa fiche au lieu de tenir sur une ligne.
  await page.evaluate(() => navigator.clipboard.writeText('Ingrédients :\n1 kg de farine\n3 œufs\n1 pincée de sel\n50 cl de lait'))
  await field.focus()
  await page.keyboard.press('Control+V')
  const sheet = page.getByRole('dialog', { name: 'Coller une recette' })
  await expect(sheet.getByRole('listitem')).toHaveCount(4)
  await expect(sheet.getByText('dans la liste')).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/coller.png` })
  await sheet.getByLabel('Sel').uncheck({ force: true })
  await sheet.getByRole('button', { name: 'Ajouter 3 produits' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3 à prendre')
  await expect(page.locator('.row', { hasText: 'Farine' })).toContainText('2 kg')
  await expect(page.getByLabel('Sel dans le caddie')).toHaveCount(0)

  // Un seul mot collé reste dans le champ.
  await page.evaluate(() => navigator.clipboard.writeText('Mangue'))
  await field.focus()
  await page.keyboard.press('Control+V')
  await expect(field).toHaveValue('Mangue')
  await expect(sheet).toHaveCount(0)

  // Seul sur la liste, il n'y a personne avec qui se répartir les produits.
  await field.fill('')
  await page.getByRole('button', { name: 'Mode magasin' }).click()
  await expect(page.getByRole('button', { name: /Je m’occupe de/ })).toHaveCount(0)
})
