import { describe, expect, it } from 'vitest'
import { canonicalBarcode, isValidBarcode } from '../../src/barcode'
import { groupBySection, guessSection, newProduct, newWeekChanges, randomId, search } from '../../src/model'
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
  const release = (tag_name: string, name = 'Rebasket.apk') => ({
    tag_name,
    body: 'Nouveautés',
    assets: [{ name, browser_download_url: `https://github.com/x/${name}` }],
  })
  it('compare les numéros de version, pas leur texte', () => {
    expect(isNewer('v1.10.0', '1.9.0')).toBe(true)
    expect(isNewer('v1.1.0', '1.1')).toBe(false)
    expect(isNewer('v1.0.9', '1.1.0')).toBe(false)
  })
  it('ne propose qu’une version plus récente, avec un APK', () => {
    expect(updateFrom(release('v1.2.0'), '1.1.0')?.version).toBe('1.2.0')
    expect(updateFrom(release('v1.1.0'), '1.1.0')).toBeNull()
    expect(updateFrom(release('v1.2.0', 'notes.txt'), '1.1.0')).toBeNull()
  })
})
