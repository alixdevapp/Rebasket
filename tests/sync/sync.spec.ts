import { expect, test } from '@playwright/test'
import { pretendApk } from '../apk'

const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-courses/databases/(default)/documents'

test('deux téléphones partagent la même liste', async ({ browser, request }) => {
  const alex = await (await browser.newContext()).newPage()
  const autreContexte = await browser.newContext()
  const autre = await autreContexte.newPage()

  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  await alex.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')
  expect(code).toMatch(/^[a-z0-9]{20}$/)

  await autre.goto(`/#rejoindre=${code}`)
  await autre.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await autre.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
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

test('chacun crée son profil et voit l’autre', async ({ browser, request }) => {
  const open = async () => (await browser.newContext()).newPage()
  const alex = await open()
  const autre = await open()
  const profil = async (page: typeof alex, name: string, avatar: string) => {
    const sheet = page.getByRole('dialog', { name: 'Qui es-tu ?' })
    await sheet.getByLabel('Prénom').fill(name)
    await sheet.getByRole('button', { name: `Avatar ${avatar}` }).click()
    await sheet.getByRole('button', { name: 'Enregistrer' }).click()
  }

  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  await profil(alex, 'Alex', '🥑')
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')

  await autre.goto(`/#rejoindre=${code}`)
  await autre.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await profil(autre, 'Camille', '🍓')
  await autre.getByRole('button', { name: 'Partage', exact: true }).click()

  await expect(alex.locator('.people li')).toHaveText([/Alex \(toi\)/, /Camille.*Aujourd’hui/])
  await expect(autre.locator('.people li')).toHaveText([/Camille \(toi\)/, /Alex.*Aujourd’hui/])

  // Chacun voit qui a ajouté un produit.
  await autre.getByRole('button', { name: 'Liste', exact: true }).click()
  await autre.getByLabel('Ajouter un produit').fill('3 Mangue')
  await autre.getByLabel('Ajouter un produit').press('Enter')
  await alex.getByRole('button', { name: 'Liste', exact: true }).click()
  const mangue = alex.getByRole('listitem').filter({ hasText: 'Mangue' })
  await expect(mangue.getByRole('img', { name: 'Ajouté par Camille' })).toHaveText('🍓')
  await alex.getByRole('checkbox', { name: 'Mangue dans le caddie' }).check({ force: true })
  await expect(mangue.getByRole('img', { name: 'Ajouté par Camille' })).toBeVisible()
  if (process.env.SHOTS) await alex.screenshot({ path: `${process.env.SHOTS}/liste.png` })
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  if (process.env.SHOTS) await alex.screenshot({ path: `${process.env.SHOTS}/partage.png` })

  // Le profil n'est pas redemandé, et se modifie.
  await autre.reload()
  await autre.getByRole('button', { name: 'Partage', exact: true }).click()
  await expect(autre.getByRole('dialog')).toHaveCount(0)
  await autre.getByRole('button', { name: 'Modifier' }).click()
  await autre.getByLabel('Prénom').fill('Cam')
  await autre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(alex.locator('.people li').nth(1)).toContainText('Cam')

  // Personne ne peut écrire la fiche d'un autre.
  const signUp = await request.post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', { data: { returnSecureToken: true } })
  const forged = await request.patch(`${DOCS}/lists/${code}/members/quelquun`, {
    headers: { Authorization: `Bearer ${(await signUp.json()).idToken}` },
    data: { fields: { id: { stringValue: 'quelquun' }, name: { stringValue: 'X' }, avatar: { stringValue: 'X' }, seen: { integerValue: 1 } } },
  })
  expect(forged.status()).toBe(403)

  // Quitter la liste retire sa fiche.
  await autre.getByRole('button', { name: 'Quitter la liste partagée' }).click()
  await autre.getByRole('button', { name: 'Quitter sur ce téléphone seulement' }).click()
  await expect(alex.locator('.people li')).toHaveCount(1)
})

test('un code inconnu est refusé', async ({ page }) => {
  await page.goto('/#rejoindre=aaaaaaaaaaaaaaaaaaaa')
  await page.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await expect(page.getByText('Aucune liste ne correspond')).toBeVisible()
})

test('l’APK rejoint la liste par l’invitation et y reste après un arrêt brutal', async ({ browser }) => {
  const alex = await (await browser.newContext()).newPage()
  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')

  const apk = await (await browser.newContext()).newPage()
  const preferences = await pretendApk(apk, { launchUrl: `rebasket://liste?rejoindre=${code}` })
  await apk.goto('/')
  await apk.getByRole('dialog', { name: 'Rejoindre' }).getByRole('button', { name: 'Fermer' }).click()
  await apk.getByLabel('Ajouter un produit').fill('Bougies')
  await apk.getByLabel('Ajouter un produit').press('Enter')
  await apk.reload()
  await apk.getByRole('button', { name: 'Rejoindre la liste' }).click()
  const title = apk.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('20 à prendre')
  expect(preferences.get('courses.lists')).toContain(code)

  // Le navigateur interne n'a rien eu le temps d'écrire.
  await apk.evaluate(() => localStorage.clear())
  await apk.reload()
  await expect(title).toHaveText('20 à prendre')

  // L'invitation s'est ajoutée : la liste de ce téléphone n'a pas bougé, et reste après avoir quitté l'autre.
  await apk.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
  await apk.getByRole('button', { name: 'Partage', exact: true }).click()
  await apk.getByRole('button', { name: 'Quitter la liste partagée' }).click()
  await apk.getByRole('button', { name: 'Quitter sur ce téléphone seulement' }).click()
  await expect(title).toHaveText('1 à prendre')
  await expect.poll(() => preferences.get('courses.lists')).not.toContain(code)
})

test('deux listes, chacune avec ses personnes et son nom commun', async ({ browser }) => {
  const open = async () => (await browser.newContext()).newPage()
  const profil = async (page: Awaited<ReturnType<typeof open>>, name: string) => {
    const sheet = page.getByRole('dialog', { name: 'Qui es-tu ?' })
    await sheet.getByLabel('Prénom').fill(name)
    await sheet.getByRole('button', { name: 'Enregistrer' }).click()
  }
  const partager = async () => {
    await alex.getByRole('button', { name: 'Partage', exact: true }).click()
    await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
    return (await alex.locator('.code').innerText()).replaceAll('-', '')
  }
  const alex = await open()
  const choose = alex.getByRole('button', { name: 'changer de liste' })
  await alex.goto('/')
  const maison = await partager()
  await profil(alex, 'Alex')
  await choose.click()
  await alex.getByLabel('Nouvelle liste').fill('Vacances')
  await alex.getByRole('button', { name: 'Créer la liste' }).click()
  const vacances = await partager()
  expect(vacances).not.toBe(maison)

  const rejoindre = async (code: string, name: string) => {
    const page = await open()
    await page.goto(`/#rejoindre=${code}`)
    await page.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
    await profil(page, name)
    return page
  }
  const camille = await rejoindre(maison, 'Camille')
  const sam = await rejoindre(vacances, 'Sam')

  await expect(sam.getByRole('button', { name: 'Vacances, changer de liste' })).toBeVisible()
  await expect(alex.locator('.people li')).toHaveText([/Alex/, /Sam/])
  await alex.getByLabel('Nom de la liste').fill('Été')
  await alex.getByLabel('Nom de la liste').press('Tab')
  await expect(sam.getByRole('button', { name: 'Été, changer de liste' })).toBeVisible()

  await choose.click()
  await alex.getByRole('dialog', { name: 'Mes listes' }).getByRole('button', { name: 'Courses' }).click()
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await expect(alex.locator('.people li')).toHaveText([/Alex/, /Camille/])

  // La sauvegarde contient les deux listes partagées, sans leur code d'accès.
  const download = alex.waitForEvent('download')
  await alex.getByRole('button', { name: 'Sauvegarder mes listes' }).click()
  const saved = (await import('node:fs')).readFileSync(await (await download).path(), 'utf8')
  expect(JSON.parse(saved).lists.map((l: { name: string }) => l.name)).toEqual(['Courses', 'Été'])
  expect(saved).not.toContain(maison)

  // Ce qui est ajouté dans l'une n'arrive pas dans l'autre.
  await alex.getByRole('button', { name: 'Liste', exact: true }).click()
  await alex.getByLabel('Ajouter un produit').fill('Mangue')
  await alex.getByLabel('Ajouter un produit').press('Enter')
  await expect(camille.getByLabel('Mangue dans le caddie')).toBeAttached()
  await expect(sam.getByLabel('Mangue dans le caddie')).toHaveCount(0)

  // Une personne déjà dans une liste en rejoint une deuxième, et garde la première.
  await sam.getByRole('button', { name: 'changer de liste' }).click()
  await sam.getByLabel('J’ai reçu une invitation').fill(maison)
  await sam.getByRole('button', { name: 'Rejoindre', exact: true }).click()
  await sam.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await expect(sam.getByLabel('Mangue dans le caddie')).toBeAttached()
  await sam.getByRole('button', { name: 'changer de liste' }).click()
  await expect(sam.getByRole('dialog', { name: 'Mes listes' }).locator('.lists li')).toHaveCount(2)
})

test('tout supprimer dans une liste partagée se voit sur l’autre téléphone, et s’annule', async ({ browser }) => {
  const alex = await (await browser.newContext()).newPage()
  const autre = await (await browser.newContext()).newPage()
  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  await alex.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')
  await autre.goto(`/#rejoindre=${code}`)
  await autre.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await autre.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
  const title = autre.getByRole('heading', { level: 1 })
  await expect(title).toHaveText('20 à prendre')

  // Une partie seulement, choisie dans l'onglet Produits.
  await alex.getByRole('button', { name: 'Produits', exact: true }).click()
  await alex.getByRole('button', { name: 'Sélectionner pour supprimer' }).click()
  await expect(alex.getByText('Ils disparaîtront aussi')).toBeVisible()
  for (const name of ['Lait', 'Riz']) await alex.locator('label.check', { hasText: name }).click()
  await alex.getByRole('button', { name: 'Supprimer 2 produits' }).click()
  await expect(title).toHaveText('18 à prendre')
  await alex.getByRole('button', { name: 'Annuler' }).click()
  await expect(title).toHaveText('20 à prendre')

  await alex.getByRole('button', { name: 'Liste', exact: true }).click()
  await alex.getByRole('button', { name: 'Vider ou tout supprimer' }).click()
  await expect(alex.getByText('pour toutes les personnes qui la partagent')).toBeVisible()
  await alex.getByRole('button', { name: 'Supprimer tous les produits' }).click()
  await alex.getByRole('button', { name: 'Oui, supprimer les 20 produits' }).click()
  await expect(title).toHaveText('On commence par quoi ?')
  await alex.getByRole('button', { name: 'Annuler' }).click()
  await expect(title).toHaveText('20 à prendre')
})

test('une liste commune se lit dans deux langues', async ({ browser }) => {
  const alex = await (await browser.newContext()).newPage()
  const autre = await (await browser.newContext({ locale: 'pl-PL' })).newPage()
  await alex.goto('/')
  await alex.getByLabel('Ajouter un produit').fill('Lait')
  await alex.getByLabel('Ajouter un produit').press('Enter')
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  await alex.getByRole('dialog', { name: 'Qui es-tu ?' }).getByRole('button', { name: 'Fermer' }).click()
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')

  await autre.goto(`/#rejoindre=${code}`)
  await autre.getByRole('button', { name: 'Dołącz', exact: false }).first().click()
  await autre.getByRole('dialog', { name: 'Kim jesteś?' }).getByRole('button', { name: 'Zamknij' }).click()
  await expect(autre.getByRole('heading', { name: 'Nabiał' })).toBeVisible()
  await autre.getByLabel('Dodaj produkt').fill('mleko kokosowe')
  await autre.getByLabel('Dodaj produkt').press('Enter')

  await alex.getByRole('navigation').getByRole('button', { name: 'Liste' }).click()
  await expect(alex.getByLabel('Mleko kokosowe dans le caddie')).toBeAttached()
  await expect(alex.getByRole('heading', { name: 'Frais et crémerie' })).toBeVisible()
  await expect(alex.getByRole('heading', { name: 'Épicerie salée' })).toBeVisible()
})

test('« Je m’en occupe » se voit sur l’autre téléphone', async ({ browser }) => {
  const open = async () => (await browser.newContext()).newPage()
  const profil = async (page: Awaited<ReturnType<typeof open>>, name: string) => {
    const sheet = page.getByRole('dialog', { name: 'Qui es-tu ?' })
    await sheet.getByLabel('Prénom').fill(name)
    await sheet.getByRole('button', { name: 'Enregistrer' }).click()
  }
  const alex = await open()
  const camille = await open()
  await alex.goto('/')
  await alex.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await alex.getByRole('button', { name: 'Partage', exact: true }).click()
  await alex.getByRole('button', { name: 'Créer la liste partagée' }).click()
  await profil(alex, 'Alex')
  const code = (await alex.locator('.code').innerText()).replaceAll('-', '')
  await camille.goto(`/#rejoindre=${code}`)
  await camille.getByRole('button', { name: 'Rejoindre dans ce navigateur' }).click()
  await profil(camille, 'Camille')

  await alex.getByRole('navigation').getByRole('button', { name: 'Liste' }).click()
  await alex.getByRole('button', { name: 'Mode magasin' }).click()
  await camille.getByRole('button', { name: 'Mode magasin' }).click()
  await alex.getByRole('button', { name: 'Je m’occupe de : Frais et crémerie' }).click()
  await alex.getByRole('button', { name: 'Je m’occupe de : Pain' }).click()
  const chezAlex = camille.locator('.others')
  await expect(chezAlex.getByRole('heading')).toContainText('Alex s’en occupe')
  await expect(chezAlex.getByRole('listitem')).toHaveCount(6)
  if (process.env.SHOTS) {
    await alex.screenshot({ path: `${process.env.SHOTS}/occupe-moi.png` })
    await chezAlex.scrollIntoViewIfNeeded()
    await camille.screenshot({ path: `${process.env.SHOTS}/occupe-autre.png` })
  }

  // Camille reprend le pain, puis coche le lait qu'Alex devait prendre.
  await camille.getByRole('button', { name: 'Je m’occupe de : Pain' }).click()
  await expect(alex.locator('.others').getByRole('listitem')).toHaveText([/Pain/])
  await camille.locator('.others .take', { hasText: 'Lait' }).click()
  await expect(alex.getByRole('heading', { level: 2, name: '19 à prendre' })).toBeVisible()
  await camille.getByRole('button', { name: 'Quitter' }).click()
  await expect(camille.locator('.row', { hasText: 'Pain' })).toContainText('Je m’en occupe')
  await expect(camille.locator('.row', { hasText: 'Beurre' })).toContainText('Alex s’en occupe')

  // Sur une liste partagée aussi, la fiche tient en largeur.
  await camille.getByRole('button', { name: 'Modifier Pain' }).click()
  const fiche = camille.locator('.sheet-body')
  expect(await fiche.evaluate((el) => [el, ...el.querySelectorAll('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0 && !x.matches('input, select')).map((x) => x.className))).toEqual([])
  await camille.getByRole('dialog', { name: 'Pain' }).getByRole('button', { name: 'Fermer' }).click()

  // Un repas créé d'un côté sert aussi de l'autre.
  await alex.getByRole('button', { name: 'Quitter' }).click()
  await alex.getByRole('navigation').getByRole('button', { name: 'Base' }).click()
  await alex.getByRole('button', { name: 'Nouveau repas' }).click()
  await alex.getByLabel('Nom du repas').fill('Crêpes')
  await alex.getByLabel('Un produit par ligne').fill('250 g farine\n3 œufs')
  await alex.getByRole('button', { name: 'Enregistrer le repas' }).click()
  await camille.getByRole('navigation').getByRole('button', { name: 'Base' }).click()
  await camille.getByRole('button', { name: 'Crêpes', exact: true }).click()
  await expect(camille.getByRole('dialog', { name: 'Crêpes' }).getByRole('listitem')).toHaveText([/Farine.*250 g/, /Œufs.*×3/])
})
