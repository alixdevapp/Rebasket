import { expect, test } from '@playwright/test'

test('noter les prix, dans la fiche ou en magasin, et voir le total', async ({ page }) => {
  const shot = (name: string) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  for (const text of ['3 lait', 'Riz', 'Sel']) {
    await page.getByLabel('Ajouter un produit').fill(text)
    await page.getByLabel('Ajouter un produit').press('Enter')
  }
  await expect(page.getByText('Total estimé')).toHaveCount(0)

  await page.getByRole('button', { name: 'Modifier Lait' }).click()
  const sheet = page.getByRole('dialog', { name: 'Lait' })
  await sheet.getByLabel('Prix').pressSequentially('1,15')
  await expect(sheet.getByText('×3 = 3,45 €')).toBeVisible()
  await sheet.getByRole('combobox', { name: 'Magasin' }).fill('Grand Frais')
  await sheet.getByLabel('Nom').click()
  await shot('prix-fiche')
  await sheet.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Total estimé : 3,45 €. 2 produits sans prix.')).toBeVisible()

  await page.getByRole('button', { name: 'Mode magasin' }).click()
  const store = page.getByRole('dialog', { name: 'Mode magasin' })
  await store.getByRole('button', { name: 'Riz' }).click()
  await store.getByLabel('Prix de Riz').pressSequentially('2.5')
  await expect(store.getByText('Dans le caddie : 2,50 € sur 5,95 €')).toBeVisible()
  await shot('prix-magasin')
  await store.getByRole('button', { name: 'Quitter' }).click()
  await page.reload()
  await expect(page.getByText('Total estimé : 5,95 €. 1 produit sans prix.')).toBeVisible()
  await shot('prix-liste')
})
