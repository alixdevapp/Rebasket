import { expect, test, type Page } from '@playwright/test'

const NUTELLA = {
  status: 1,
  product: { product_name_fr: 'Pâte à tartiner', brands: 'Nutella,Ferrero', categories_tags: ['en:breakfasts', 'en:spreads'] },
}

const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name }).click()
const add = async (page: Page, name: string) => {
  await page.getByLabel('Ajouter un produit').fill(name)
  await page.getByLabel('Ajouter un produit').press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.route('https://world.openfoodfacts.org/**', (route) =>
    route.request().url().includes('/3017620422003')
      ? route.fulfill({ json: NUTELLA })
      : route.fulfill({ status: 404, json: { status: 0 } }),
  )
  await page.goto('/')
})

test('une semaine de courses : base, ajout ponctuel, puis nouvelle semaine', async ({ page }) => {
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 à prendre')

  await add(page, 'Bougies')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('21 à prendre')
  await page.getByLabel('Bougies dans le caddie').check({ force: true })
  await page.getByLabel('Lait dans le caddie').check({ force: true })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('19 à prendre')

  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('19 à prendre')

  await page.getByRole('button', { name: 'Nouvelle semaine' }).click()
  await page.getByRole('button', { name: 'Remettre la base dans la liste' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 à prendre')
  await expect(page.getByLabel('Bougies dans le caddie')).toHaveCount(0)

  await tab(page, 'Produits')
  await expect(page.getByRole('button', { name: /Bougies/ })).toBeVisible()
})

test('ne pas prendre un produit de la base cette semaine', async ({ page }) => {
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await tab(page, 'Base')
  await page.getByLabel('Riz cette semaine').uncheck({ force: true })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 produits chaque semaine')
  await tab(page, 'Liste')
  await expect(page.getByLabel('Riz dans le caddie')).toHaveCount(0)
})

test('scanner avec la caméra, noter, puis reconnaître le produit', async ({ page }) => {
  await page.getByRole('button', { name: 'Scanner' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nouveau produit' })
  await expect(sheet.getByLabel('Nom')).toHaveValue('Pâte à tartiner', { timeout: 15_000 })
  await expect(sheet.getByLabel('Marque')).toHaveValue('Nutella')
  await expect(sheet.getByLabel('Rayon')).toHaveValue('epicerie-sucree')
  await sheet.getByLabel('4 sur 5').click()
  await sheet.getByLabel('Commentaire').fill('Trop bon')
  await sheet.getByRole('button', { name: 'Ajouter à la liste' }).click()
  await expect(page.getByLabel('Pâte à tartiner dans le caddie')).toBeAttached()

  await page.getByRole('button', { name: 'Scanner' }).click()
  await page.getByRole('button', { name: 'Voir la fiche' }).click({ timeout: 15_000 })
  const known = page.getByRole('dialog', { name: 'Pâte à tartiner' })
  await expect(known.getByLabel('Commentaire')).toHaveValue('Trop bon', { timeout: 15_000 })
  await known.getByRole('button', { name: 'Fermer' }).click()

  await tab(page, 'Produits')
  await page.getByRole('button', { name: 'On a aimé' }).click()
  await expect(page.getByText('Trop bon')).toBeVisible()
})

test('sans caméra, le numéro se tape et un produit inconnu se nomme à la main', async ({ page }) => {
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotAllowedError'))
  })
  await page.getByRole('button', { name: 'Scanner' }).click()
  await expect(page.getByText('L’app n’a pas accès à l’appareil photo')).toBeVisible()
  await page.getByLabel('Numéro du code-barres').fill('96385075')
  await page.getByRole('button', { name: 'Chercher ce numéro' }).click()
  await expect(page.getByText('Ce numéro ne correspond pas')).toBeVisible()
  await page.getByLabel('Numéro du code-barres').fill('96385074')
  await page.getByRole('button', { name: 'Chercher ce numéro' }).click()
  await expect(page.getByText('Code-barres inconnu (96385074)')).toBeVisible()
  await page.getByLabel('Nom').fill('Savon du marché')
  await page.getByRole('button', { name: 'Ajouter à la liste' }).click()
  await expect(page.getByLabel('Savon du marché dans le caddie')).toBeAttached()
})

test('ajouter un rayon et y ranger un produit', async ({ page }) => {
  await add(page, 'Croquettes')
  await tab(page, 'Partage')
  await page.getByLabel('Nouveau rayon').fill('Animaux')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await tab(page, 'Liste')
  await page.getByRole('button', { name: 'Modifier Croquettes' }).click()
  await page.getByLabel('Rayon').selectOption({ label: 'Animaux' })
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: 'Animaux' })).toBeVisible()
})

test('toucher la ligne coche le produit, les trois points ouvrent sa fiche', async ({ page }) => {
  await add(page, 'Croquettes')
  const box = page.getByLabel('Croquettes dans le caddie')
  await page.locator('.name', { hasText: 'Croquettes' }).click()
  await expect(box).toBeChecked()
  // Le vide à droite du nom compte aussi.
  const row = (await page.locator('.check').boundingBox())!
  await page.mouse.click(row.x + row.width - 10, row.y + row.height / 2)
  await expect(box).not.toBeChecked()
  await page.getByRole('button', { name: 'Modifier Croquettes' }).click()
  await expect(page.getByRole('dialog', { name: 'Croquettes' })).toBeVisible()
  await expect(box).not.toBeChecked()
})

test('l’ajout rapide remplit la quantité, le magasin et l’icône', async ({ page }) => {
  await add(page, '2 L lait @Lidl')
  const row = page.locator('.row')
  await expect(row).toContainText('🥛')
  await expect(row).toContainText('Lait')
  await expect(row).toContainText('Lidl')
  await expect(row).toContainText('2 L')

  // Le même produit est complété, pas créé en double.
  await add(page, '3 L laits')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('3 L')
  await expect(row).toContainText('Lidl')

  // Le magasin commencé se complète d'un toucher.
  await page.getByLabel('Ajouter un produit').fill('pain @gra')
  await page.getByRole('button', { name: 'Grand Frais' }).click()
  await page.getByLabel('Ajouter un produit').press('Enter')
  await expect(row).toHaveCount(2)
  await expect(page.getByText('Grand Frais')).toBeVisible()
})

test('trier par magasin garde tous les produits et se souvient du choix', async ({ page }) => {
  for (const text of ['lait @Lidl', 'pommes @Grand Frais', 'sel']) await add(page, text)
  const groups = page.locator('.group h2')
  await expect(groups).toHaveText(['Fruits et légumes', 'Frais et crémerie', 'Épicerie salée'])
  await page.getByRole('button', { name: 'Par magasin' }).click()
  await expect(groups).toHaveText(['Grand Frais', 'Lidl', 'Sans magasin'])
  await page.getByText('Lait').click()
  await expect(page.getByLabel('Lait dans le caddie')).toBeChecked()
  await page.reload()
  await expect(groups).toHaveText(['Grand Frais', 'Lidl', 'Sans magasin'])
  await page.getByRole('button', { name: 'Par rayon' }).click()
  await expect(groups).toHaveCount(3)
  await expect(groups.first()).toHaveText('Fruits et légumes')
})

test('sans liste partagée, Partage dit où les personnes s’afficheront, et rien ne défile sous l’heure', async ({ page }) => {
  await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 50 } })
  await page.goto('/')
  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  await expect(page.getByText('Les autres personnes s’afficheront ici')).toBeVisible()

  await page.mouse.wheel(0, 120)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/haut.png` })
  // Un point de la bande du haut touche la page elle-même, pas le contenu qui défile dessous.
  expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, 25)?.tagName)).toBe('BODY')

  // Le champ d'ajout, qui reste collé en haut, s'arrête sous l'heure.
  await page.getByRole('button', { name: 'Liste', exact: true }).click()
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.mouse.wheel(0, 600)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/haut-liste.png` })
  expect((await page.getByLabel('Ajouter un produit').boundingBox())!.y).toBeGreaterThanOrEqual(50)
})

test('dans un navigateur Android, une invitation propose d’abord d’ouvrir l’app', async ({ page }) => {
  await page.goto('/#rejoindre=aaaaaaaaaaaaaaaaaaaa')
  await expect(page.getByRole('link', { name: 'Ouvrir dans l’app Rebasket' })).toHaveAttribute(
    'href', /^intent:\/\/liste\?rejoindre=a{20}#Intent;scheme=rebasket;package=io\.github\.cramy25\.rebasket;/,
  )
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/invitation.png` })
})

test('plusieurs listes : la première reste intacte, chacune garde ses produits', async ({ page }) => {
  // Une liste enregistrée par une version d'avant la 1.5.
  await page.goto('/')
  await page.getByLabel('Ajouter un produit').fill('Lait')
  await page.getByLabel('Ajouter un produit').press('Enter')
  await page.evaluate(() => localStorage.removeItem('courses.lists'))
  await page.reload()

  const choose = page.getByRole('button', { name: 'changer de liste' })
  await expect(choose).toHaveAccessibleName('Courses, changer de liste')
  await choose.click()
  const sheet = page.getByRole('dialog', { name: 'Mes listes' })
  await sheet.getByLabel('Nouvelle liste').fill('Bricolage')
  await sheet.getByRole('button', { name: 'Créer la liste' }).click()
  await expect(choose).toHaveAccessibleName('Bricolage, changer de liste')
  await expect(page.getByLabel('Lait dans le caddie')).toHaveCount(0)
  await page.getByLabel('Ajouter un produit').fill('Vis')
  await page.getByLabel('Ajouter un produit').press('Enter')
  await expect(page.getByLabel('Vis dans le caddie')).toBeAttached()

  await page.reload()
  await expect(page.getByLabel('Vis dans le caddie')).toBeAttached()
  await choose.click()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/listes.png` })
  await sheet.getByRole('button', { name: 'Courses' }).click()
  await expect(page.getByLabel('Lait dans le caddie')).toBeAttached()
  await expect(page.getByLabel('Vis dans le caddie')).toHaveCount(0)

  // Renommer, puis supprimer l'autre.
  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  await page.getByLabel('Nom de la liste').fill('Maison')
  await page.getByLabel('Nom de la liste').press('Tab')
  await expect(choose).toHaveAccessibleName('Maison, changer de liste')
  await choose.click()
  await sheet.getByRole('button', { name: 'Bricolage' }).click()
  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  await page.getByRole('button', { name: 'Supprimer cette liste' }).click()
  await page.getByRole('button', { name: 'Supprimer « Bricolage » et ses produits' }).click()
  await expect(choose).toHaveAccessibleName('Maison, changer de liste')
  await expect(page.getByLabel('Lait dans le caddie')).toBeAttached()
  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Supprimer cette liste' })).toHaveCount(0)
})

test('le magasin se choisit dans un menu, ou se tape', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Ajouter un produit').fill('Lait @Chez Paul')
  await page.getByLabel('Ajouter un produit').press('Enter')
  const field = page.getByRole('combobox', { name: 'Magasin' })
  const menu = page.getByRole('listbox', { name: 'Magasins' })
  const openSheet = () => page.getByRole('button', { name: /^Modifier Lait/ }).click()

  // Choisir : les magasins déjà utilisés viennent d'abord, puis les enseignes.
  await openSheet()
  await page.getByRole('button', { name: 'Voir les magasins' }).click()
  await expect(menu.getByRole('option').nth(0)).toHaveText('Peu importe')
  await expect(menu.getByRole('option').nth(1)).toHaveText('Chez')
  await expect(menu).toBeInViewport({ ratio: 1 })
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/magasins.png` })
  }
  await menu.getByRole('option', { name: 'Lidl' }).click()
  await expect(field).toHaveValue('Lidl')
  await expect(menu).toHaveCount(0)

  // Taper filtre, sans tenir compte des accents.
  await field.fill('marche')
  await expect(menu.getByRole('option')).toHaveText(['Marché', 'Intermarché'])
  await menu.getByRole('option', { name: 'Intermarché' }).click()
  await expect(field).toHaveValue('Intermarché')

  // Un nom inconnu s'ajoute, et Entrée ferme le menu sans fermer la fiche.
  await field.fill('Ferme du coin')
  await expect(menu.getByRole('option')).toHaveText(['Utiliser « Ferme du coin »'])
  await field.press('Enter')
  await expect(menu).toHaveCount(0)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Lait' })).toContainText('Ferme du coin')

  // Il est ensuite proposé en premier, et « Peu importe » l'enlève.
  await openSheet()
  await field.click()
  await expect(menu.getByRole('option').nth(1)).toHaveText('Ferme du coin')
  await menu.getByRole('option', { name: 'Peu importe' }).click()
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Lait' })).not.toContainText('Ferme du coin')
})

test('vider la liste garde les produits, tout supprimer les efface, et les deux s’annulent', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.getByLabel('Lait dans le caddie').check({ force: true })
  const title = page.getByRole('heading', { level: 1 })
  const empty = page.getByRole('button', { name: 'Vider ou tout supprimer' })
  const undo = page.getByRole('button', { name: 'Annuler' })

  await empty.click()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vider.png` })
  await page.getByRole('button', { name: 'Vider la liste de courses' }).click()
  await expect(title).toHaveText('La liste est vide')
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/annuler.png` })
  await undo.click()
  await expect(title).toHaveText('19 à prendre')
  await expect(page.getByLabel('Lait dans le caddie')).toBeChecked()

  // Vidée pour de bon : la base et les produits restent.
  await empty.click()
  await page.getByRole('button', { name: 'Vider la liste de courses' }).click()
  await page.getByRole('button', { name: 'Base', exact: true }).click()
  await expect(title).toHaveText('20 produits chaque semaine')

  await page.getByRole('button', { name: 'Liste', exact: true }).click()
  await empty.click()
  await expect(page.getByRole('button', { name: 'Vider la liste de courses' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Supprimer tous les produits' }).click()
  await page.getByRole('button', { name: 'Oui, supprimer les 20 produits' }).click()
  await expect(title).toHaveText('On commence par quoi ?')
  await undo.click()
  await page.getByRole('button', { name: 'Base', exact: true }).click()
  await expect(title).toHaveText('20 produits chaque semaine')
})

test('mode magasin : ce qui est pris descend, s’annule, et un double appui ne coche pas le suivant', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Partir de 20 produits courants' }).click()
  await page.getByRole('button', { name: 'Modifier Pommes', exact: true }).click()
  await page.getByRole('button', { name: 'Urgent' }).click()
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  await page.getByRole('button', { name: 'Mode magasin' }).click()
  const mode = page.getByRole('dialog', { name: 'Mode magasin' })
  await expect(mode.getByRole('heading', { level: 2 })).toHaveText('20 à prendre')
  const first = mode.getByRole('listitem').first()
  await expect(first).toContainText('Pommes')
  await expect(first).toContainText('Urgent')

  await first.getByRole('button').dblclick()
  await expect(mode.getByRole('heading', { level: 2 })).toHaveText('19 à prendre')
  await expect(mode.locator('.taken')).toContainText('Pommes')
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/magasin.png` })
  await mode.getByRole('button', { name: 'Annuler' }).click()
  await expect(mode.getByRole('heading', { level: 2 })).toHaveText('20 à prendre')
  await mode.getByRole('button', { name: 'Quitter' }).click()
  await expect(mode).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('20 à prendre')
})

test('un produit acheté deux fois est proposé dans la liste, puis dans la base', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('Ajouter un produit').fill('Mangue')
    await page.getByLabel('Ajouter un produit').press('Enter')
    await page.getByLabel('Mangue dans le caddie').check({ force: true })
    await page.getByRole('button', { name: 'Vider ou tout supprimer' }).click()
    await page.getByRole('button', { name: 'Vider la liste de courses' }).click()
  }
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/souvent.png` })
  await page.getByRole('button', { name: 'Ajouter Mangue à la liste' }).click()
  await expect(page.getByLabel('Mangue dans le caddie')).toBeAttached()
  await expect(page.getByRole('button', { name: 'Ajouter Mangue à la liste' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Base', exact: true }).click()
  await page.getByRole('button', { name: 'Mettre Mangue dans la base' }).click()
  await expect(page.getByRole('switch', { name: 'Mangue cette semaine' })).toBeChecked()
})

test('une photo se met sur un produit, puis la sauvegarde la rend sur un autre téléphone', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByLabel('Ajouter un produit').fill('Café')
  await page.getByLabel('Ajouter un produit').press('Enter')
  await page.getByRole('button', { name: 'Modifier Café' }).click()
  // Une grande photo, comme celles d'un téléphone.
  const big = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 })
    const context = canvas.getContext('2d')!
    context.fillStyle = '#a0522d'
    context.fillRect(0, 0, 3000, 2000)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByRole('button', { name: 'Ajouter une photo' }).click()
  await page.getByLabel('Choisir une photo').setInputFiles({ name: 'cafe.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') })
  await expect(page.locator('.photo-button img')).toBeVisible()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/photo.png` })
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  const picture = page.locator('.row .picture')
  await expect(picture).toBeVisible()
  expect(await picture.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([280, 187])
  expect((await picture.getAttribute('src'))!.length).toBeLessThan(30_000)

  await page.getByRole('button', { name: 'Partage', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Sauvegarder mes listes' }).click()
  const file = await (await download).path()

  const other = await (await browser.newContext({ serviceWorkers: 'block' })).newPage()
  await other.goto('/')
  await other.getByLabel('Ajouter un produit').fill('Pain')
  await other.getByLabel('Ajouter un produit').press('Enter')
  await other.getByRole('button', { name: 'Partage', exact: true }).click()
  await other.getByLabel('Restaurer une sauvegarde').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(other.getByText('Ce fichier n’est pas une sauvegarde')).toBeVisible()
  if (process.env.SHOTS) await other.locator('.card', { hasText: 'Sauvegarde' }).screenshot({ path: `${process.env.SHOTS}/sauvegarde.png` })
  await other.getByLabel('Restaurer une sauvegarde').setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: (await import('node:fs')).readFileSync(file) })
  await expect(other.getByRole('button', { name: 'Courses (sauvegarde), changer de liste' })).toBeVisible()
  await expect(other.getByLabel('Café dans le caddie')).toBeAttached()
  await expect(other.locator('.row .picture')).toBeVisible()
  await other.getByRole('button', { name: 'changer de liste' }).click()
  await other.getByRole('dialog', { name: 'Mes listes' }).getByRole('button', { name: /^Courses\s*Seulement/ }).click()
  await expect(other.getByLabel('Pain dans le caddie')).toBeAttached()
})

test('la quantité se voit dans la liste et en mode magasin', async ({ page }) => {
  await page.goto('/')
  for (const text of ['5 yaourts', '2 L lait', '1 pain', '3 paquets de pâtes complètes']) {
    await page.getByLabel('Ajouter un produit').fill(text)
    await page.getByLabel('Ajouter un produit').press('Enter')
  }
  const row = (name: string) => page.getByRole('listitem').filter({ hasText: name })
  await expect(row('Yaourts').locator('.qty')).toHaveText('×5')
  await expect(row('Lait').locator('.qty')).toHaveText('2 L')
  await expect(row('Pain').locator('.qty')).toHaveCount(0)
  await page.getByLabel('Lait dans le caddie').check({ force: true })
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/quantite.png` })
  await page.getByRole('button', { name: 'Mode magasin' }).click()
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/quantite-magasin.png` })
  await expect(page.getByRole('dialog').getByText('×5')).toBeVisible()
})

for (const [width, height] of [[360, 640], [412, 839]]) {
  test(`la fiche d’un produit tient sans défiler sur un écran de ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByLabel('Ajouter un produit').fill('2 L Lait demi-écrémé bio de la ferme @Lidl')
    await page.getByLabel('Ajouter un produit').press('Enter')
    await page.getByRole('button', { name: /^Modifier Lait/ }).click()
    const sheet = page.getByRole('dialog')
    const hidden = () => sheet.evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])
    expect(await hidden()).toEqual([0, 0])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/fiche-${width}.png` })
    await expect(sheet.getByRole('button', { name: 'à la liste' })).toHaveCount(0)
    await sheet.getByRole('button', { name: 'Chaque semaine' }).click()

    // Le menu des magasins reste entier, et la suppression demande une confirmation.
    await sheet.getByRole('button', { name: 'Voir les magasins' }).click()
    await expect(sheet.getByRole('listbox')).toBeInViewport({ ratio: 1 })
    await sheet.getByRole('option', { name: 'Leclerc' }).click()
    await sheet.getByRole('button', { name: 'Supprimer le produit' }).click()
    await sheet.getByRole('button', { name: 'Garder' }).click()

    // Clavier ouvert : l'écran rétrécit, et « Enregistrer » reste à portée.
    await page.setViewportSize({ width, height: height - 280 })
    await expect(sheet.getByRole('button', { name: 'Enregistrer' })).toBeInViewport({ ratio: 1 })
    await sheet.getByRole('button', { name: 'Enregistrer' }).click()
    await page.setViewportSize({ width, height })

    // Ajouter ou retirer de la liste se fait depuis l'onglet Produits.
    await page.getByRole('button', { name: 'Produits', exact: true }).click()
    const inList = page.getByRole('switch', { name: 'dans la liste' })
    await expect(inList).toBeChecked()
    await inList.click({ force: true })
    await page.getByRole('button', { name: 'Liste', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La liste est vide')
  })
}
