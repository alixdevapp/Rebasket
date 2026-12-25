import { describe, expect, it } from 'vitest'
import { canonicalBarcode, isValidBarcode } from '../../src/barcode'
import { clearedList, oftenBought, urgentFirst, groupByShop, groupBySection, guessSection, newProduct, newWeekChanges, randomId, search, signAdditions } from '../../src/model'
import { lastSeen } from '../../src/people'
import { parseCode } from '../../src/store'
import { isNewer, updateFrom } from '../../src/updates'

describe('nouvelle semaine', () => {
  const base = { inBase: true }
  it('remet la base, sort les achats ponctuels pris et garde ceux qui manquent', () => {
    const products = [
      newProduct({ name: 'Lait', ...base, inList: true, checked: true }),
      newProduct({ name: 'Pain', ...base, inList: false }),
      newProduct({ name: 'Riz', ...base, inList: true }),
      newProduct({ name: 'Bougies', inList: true, checked: true }),
      newProduct({ name: 'Safran', inList: true }),
    ]
    const changes = newWeekChanges(products)
    expect(changes.map((p) => [p.name, p.inList, p.checked])).toEqual([
      ['Lait', true, false],
      ['Pain', true, false],
      ['Bougies', false, false],
    ])
  })
})

describe('rayons', () => {
  it.each([
    ['Pommes de terre', 'fruits-legumes'],
    ['Pâtes', 'epicerie-salee'],
    ['Œufs', 'frais'],
    ['Thé vert', 'epicerie-sucree'],
    ['Thon', 'epicerie-salee'],
    ['Eau gazeuse', 'boissons'],
    ['Poireaux', 'fruits-legumes'],
    ['Sauce tomate', 'epicerie-salee'],
    ['Bougies', 'divers'],
  ])('range %s dans %s', (name, section) => expect(guessSection(name)).toBe(section))

  it('se sert des catégories quand le nom ne dit rien', () =>
    expect(guessSection('Nutella', ['en:breakfasts', 'en:spreads'])).toBe('epicerie-sucree'))

  it('range par magasin, dans l’ordre des rayons, et finit par ce qui n’a pas de magasin', () => {
    const sections = [{ id: 'b', name: 'B' }, { id: 'a', name: 'A' }]
    const groups = groupByShop(
      [
        newProduct({ name: 'Sel', sectionId: 'a' }),
        newProduct({ name: 'Ail', sectionId: 'a', shop: 'lidl' }),
        newProduct({ name: 'Zeste', sectionId: 'b', shop: 'Lidl' }),
        newProduct({ name: 'Pain', sectionId: 'a', shop: 'Grand Frais' }),
      ],
      sections,
    )
    expect(groups.map((g) => [g.section.name, g.products.map((p) => p.name)])).toEqual([
      ['Grand Frais', ['Pain']],
      ['Lidl', ['Zeste', 'Ail']],
      ['Sans magasin', ['Sel']],
    ])
  })

  it('garde visibles les produits d’un rayon supprimé', () => {
    const groups = groupBySection([newProduct({ name: 'X', sectionId: 'disparu' })], [{ id: 'a', name: 'A' }])
    expect(groups.map((g) => g.section.name)).toEqual(['Sans rayon'])
  })
})

it('cherche sans tenir compte des accents', () => {
  expect(search([newProduct({ name: 'Crème brûlée' })], 'creme bru')).toHaveLength(1)
})

it('vérifie les codes-barres', () => {
  expect(isValidBarcode('3017620422003')).toBe(true)
  expect(isValidBarcode('3017620422004')).toBe(false)
  expect(isValidBarcode('96385074')).toBe(true)
  expect(canonicalBarcode('036000291452')).toBe('0036000291452')
})

it('lit un code d’invitation sous toutes ses formes', () => {
  const code = randomId()
  expect(parseCode(code)).toBe(code)
  expect(parseCode(code.match(/.{5}/g)!.join('-').toUpperCase())).toBe(code)
  expect(parseCode(`https://exemple.fr/courses/#rejoindre=${code}`)).toBe(code)
  expect(parseCode('trop-court')).toBeNull()
})

describe('mises à jour', () => {
  const latest = (version: string) => ({ version, apk: `Rebasket-${version}.apk`, notes: '' })
  it('compare les numéros de version, pas leur texte', () => {
    expect(isNewer('1.10.0', '1.9.0')).toBe(true)
    expect(isNewer('1.1.0', '1.1')).toBe(false)
    expect(isNewer('1.0.9', '1.1.0')).toBe(false)
  })
  it('ne propose qu’une version plus récente', () => {
    expect(updateFrom(latest('1.2.0'), '1.1.0')?.url).toBe(
      'https://alixdevapp.github.io/Rebasket/telechargement/Rebasket-1.2.0.apk',
    )
    expect(updateFrom(latest('1.1.0'), '1.1.0')).toBeNull()
  })
})

it('dit quand une personne est venue', () => {
  const now = new Date(2026, 11, 23, 9).getTime()
  expect(lastSeen(new Date(2026, 11, 23, 1).getTime(), now)).toBe('Aujourd’hui')
  expect(lastSeen(new Date(2026, 11, 22, 23).getTime(), now)).toBe('Hier')
  expect(lastSeen(new Date(2026, 11, 20, 12).getTime(), now)).toBe('Il y a 3 jours')
  expect(lastSeen(new Date(2026, 11, 1).getTime(), now)).toBe('Le 1 décembre')
})

describe('qui a ajouté quoi', () => {
  const inList = newProduct({ name: 'Lait', inList: true, addedBy: 'alex' })
  const outside = newProduct({ name: 'Mangue' })

  it('signe ce qui entre dans la liste, pas ce qui y est déjà', () => {
    const added = signAdditions([{ ...inList, checked: true }, { ...outside, inList: true }], [inList, outside], 'camille')
    expect(added.map((p) => p.addedBy)).toEqual(['alex', 'camille'])
  })
  it('oublie qui l’a ajouté quand la base revient, sauf pour ce qui n’a pas été trouvé', () => {
    const taken = newProduct({ name: 'Pain', inBase: true, inList: true, checked: true, addedBy: 'alex' })
    const missed = newProduct({ name: 'Riz', inList: true, addedBy: 'alex' })
    expect(newWeekChanges([taken, missed]).map((p) => [p.name, p.addedBy])).toEqual([['Pain', '']])
  })
})

describe('souvent achetés', () => {
  const buy = (p: ReturnType<typeof newProduct>) => clearedList([{ ...p, inList: true, checked: true }])[0]
  it('compte ce qui a été pris, pas ce qui a seulement été listé', () => {
    const mango = buy(buy(newProduct({ name: 'Mangue' })))
    const [skipped] = clearedList([newProduct({ name: 'Kiwi', inList: true })])
    expect([mango.bought, skipped.bought]).toEqual([2, 0])
    expect(newWeekChanges([{ ...mango, inList: true, checked: true }])[0].bought).toBe(3)
  })
  it('propose les plus fréquents, sans ceux de la base', () => {
    const products = [['Mangue', 2], ['Kiwi', 1], ['Bière', 5]].map(([name, bought]) => newProduct({ name: String(name), bought: Number(bought) }))
    products.push(newProduct({ name: 'Lait', bought: 9, inBase: true }))
    expect(oftenBought(products).map((p) => p.name)).toEqual(['Bière', 'Mangue'])
  })
})

it('un produit urgent passe devant, et ne l’est plus une fois acheté', () => {
  const urgent = newProduct({ name: 'Riz', tag: 'urgent', inList: true, checked: true })
  const promo = newProduct({ name: 'Café', tag: 'promo', inList: true, checked: true })
  expect(urgentFirst([promo, urgent])[0].name).toBe('Riz')
  expect(clearedList([urgent, promo]).map((p) => p.tag)).toEqual(['', 'promo'])
})
