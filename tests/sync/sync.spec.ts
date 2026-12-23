import { expect, test } from '@playwright/test'

const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-courses/databases/(default)/documents'

test('deux téléphones partagent la même liste', async ({ browser, request }) => {
  const alex = await (await browser.newContext()).newPage()
  const autreContexte = await browser.newContext()
  const autre = await autreContexte.newPage()

  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await alex.getByRole('button', { name: 'Partage' }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')
  expect(code).toMatch(/^[a-z0-9]{20}$/)

  await autre.goto(`/#rejoindre=${code}`)
  await autre.getByRole('button', { name: 'Rejoindre la liste' }).click()
  const titreAutre = autre.getByRole('heading', { level: 1 })
  await expect(titreAutre).toHaveText('20 à prendre')

  await alex.getByRole('navigation').getByRole('button', { name: 'Liste' }).click()
  const titreAlex = alex.getByRole('heading', { level: 1 })

  // Cocher et ajouter d'un côté se voit de l'autre.
  await autre.getByLabel('Lait dans le caddie').check({ force: true })
  await expect(titreAlex).toHaveText('19 à prendre')
  await alex.getByLabel('Ajouter un produit').fill('Bougies')
  await alex.getByLabel('Ajouter un produit').press('Enter')
  await expect(titreAutre).toHaveText('20 à prendre')

  // Le magasin de l'ajout rapide se partage aussi.
  await alex.getByLabel('Ajouter un produit').fill('lait 2 L @Lidl')
  await alex.getByLabel('Ajouter un produit').press('Enter')
  await expect(autre.getByText('Lidl')).toBeVisible()
  await autre.getByLabel('Lait dans le caddie').check({ force: true })
  await expect(titreAlex).toHaveText('20 à prendre')

  // Sans réseau, la liste reste utilisable et se rattrape au retour.
  await autreContexte.setOffline(true)
  await autre.getByLabel('Pain dans le caddie').check({ force: true })
  await expect(titreAutre).toHaveText('19 à prendre')
  await alex.getByLabel('Riz dans le caddie').check({ force: true })
  await expect(titreAlex).toHaveText('19 à prendre')
  await autreContexte.setOffline(false)
  await expect(titreAlex).toHaveText('18 à prendre', { timeout: 30_000 })
  await expect(titreAutre).toHaveText('18 à prendre', { timeout: 30_000 })

  // La liste est retrouvée après fermeture de l'app.
  await autre.reload()
  await expect(titreAutre).toHaveText('18 à prendre')

  // Sans connexion à l'app, rien n'est lisible, et personne ne peut lister les codes.
  expect((await request.get(`${DOCS}/lists/${code}`)).status()).toBe(403)
  const signUp = await request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', { data: { returnSecureToken: true } })
  const headers = { Authorization: `Bearer ${(await signUp.json()).idToken}` }
  expect((await request.get(`${DOCS}/lists/${code}`, { headers })).status()).toBe(200)
  expect((await request.get(`${DOCS}/lists`, { headers })).status()).toBe(403)
})

test('un code inconnu est refusé', async ({ page }) => {
  await page.goto('/#rejoindre=aaaaaaaaaaaaaaaaaaaa')
  await page.getByRole('button', { name: 'Rejoindre la liste' }).click()
  await expect(page.getByText('Aucune liste ne correspond')).toBeVisible()
})
