import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { emojiFor } from '../../src/emoji'
import { en } from '../../src/i18n/en'
import { fr } from '../../src/i18n/fr'
import { pl } from '../../src/i18n/pl'
import { preferredLanguage, sectionLabel, setLanguage } from '../../src/i18n'
import { DEFAULT_SECTIONS, groupByShop, guessSection, newProduct } from '../../src/model'
import { lastSeen } from '../../src/people'
import { parseQuickAdd } from '../../src/quickAdd'
import { updateFrom } from '../../src/updates'

afterEach(() => setLanguage('fr'))

it('suit la langue du téléphone, sinon l’anglais', () => {
  expect(preferredLanguage(['pl-PL', 'en-US'])).toBe('pl')
  expect(preferredLanguage(['de-DE', 'fr-FR'])).toBe('fr')
  expect(preferredLanguage(['de-DE'])).toBe('en')
})

it('traduit un rayon d’origine, pas un rayon renommé ou ajouté', () => {
  setLanguage('pl')
  expect(sectionLabel(DEFAULT_SECTIONS[0])).toBe('Owoce i warzywa')
  expect(sectionLabel({ id: 'boissons', name: 'Drinks' })).toBe('Napoje')
  expect(sectionLabel({ id: 'boissons', name: 'Cave à vin' })).toBe('Cave à vin')
  expect(sectionLabel({ id: 'x1', name: 'Boissons' })).toBe('Boissons')
})

it('accorde les nombres', () => {
  expect([1, 2, 5, 12, 22, 25].map(pl.baseCount)).toEqual([
    '1 produkt co tydzień', '2 produkty co tydzień', '5 produktów co tydzień', '12 produktów co tydzień', '22 produkty co tydzień', '25 produktów co tydzień',
  ])
  expect([1, 2].map(en.baseCount)).toEqual(['1 product every week', '2 products every week'])
  expect([1, 2].map(fr.baseCount)).toEqual(['1 produit chaque semaine', '2 produits chaque semaine'])
})

it.each([['fr', fr], ['en', en], ['pl', pl]] as const)('les produits de départ ont un rayon et une icône reconnus (%s)', (_, texts) => {
  for (const [name, section] of texts.starter) {
    expect([name, guessSection(name)]).toEqual([name, section])
    expect([name, emojiFor({ name, sectionId: '' })]).not.toEqual([name, '🛒'])
  }
})

it.each([
  ['Green beans', 'fruits-legumes'], ['Sweet potatoes', 'fruits-legumes'], ['Peanut butter', 'epicerie-sucree'], ['Tomato sauce', 'epicerie-salee'],
  ['Orange juice', 'boissons'], ['Dish soap', 'maison'], ['Ice cream', 'surgeles'], ['Chocolate milk', 'epicerie-sucree'],
  ['Sok pomarańczowy', 'boissons'], ['Masło orzechowe', 'epicerie-sucree'], ['Pasta do zębów', 'hygiene'], ['Łosoś', 'boucherie'], ['Mąka', 'epicerie-sucree'],
  ['Jogurt truskawkowy', 'frais'], ['Lody', 'surgeles'], ['Śmietana', 'frais'],
])('range « %s »', (name, section) => expect(guessSection(name)).toBe(section))

describe('ajout rapide', () => {
  it.each([
    ['2 bottles of water @Lidl', 'Water', '2 bottles', 'Lidl'], ['two baguettes', 'Baguettes', '2', ''], ['500 g flour', 'Flour', '500 g', ''],
    ['3 butelki wody', 'Wody', '3 butelki', ''], ['pięć jabłek', 'Jabłek', '5', ''], ['2 szt. łosoś', 'Łosoś', '2 szt.', ''], ['mleko 2 litry', 'Mleko', '2 L', ''],
    ['six œufs', 'Œufs', '6', ''],
  ])('%s', (text, name, qty, shop) => expect(parseQuickAdd(text)).toEqual({ name, qty, shop }))

  it('écrit les décimales comme la langue', () => {
    expect(parseQuickAdd('1.5 kg riz').qty).toBe('1,5 kg')
    setLanguage('en')
    expect(parseQuickAdd('1.5 kg rice').qty).toBe('1.5 kg')
  })
})

it('traduit les dates, les magasins et les nouveautés', () => {
  setLanguage('en')
  const now = new Date(2026, 11, 23).getTime()
  expect(lastSeen(new Date(2026, 11, 20).getTime(), now)).toBe('3 days ago')
  expect(lastSeen(new Date(2026, 10, 2).getTime(), now)).toBe('On November 2')
  expect(groupByShop([newProduct({ name: 'Milk' })], DEFAULT_SECTIONS)[0].section.name).toBe('No shop')
  const latest = { version: '2.0.0', apk: 'a.apk', notes: 'Bonjour', translations: { en: 'Hello' } }
  expect(updateFrom(latest, '1.9.0')?.notes).toBe('Hello')
  setLanguage('pl')
  expect(updateFrom(latest, '1.9.0')?.notes).toBe('Bonjour')
})

// Un texte oublié dans un écran resterait en français pour tout le monde.
it('aucun texte français en dur dans les écrans', () => {
  for (const file of readdirSync('src').filter((name) => name.endsWith('.tsx'))) {
    const code = readFileSync(`src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/console\.\w+\(.*/g, '')
    expect([file, code.match(/.*(?:[àâçéèêëîïôûùœÀÉ’«»]|>\s*[A-Z][a-z ]+<\/|(?:title|placeholder|aria-label)="[^"]*[a-z][^"]*").*/g)]).toEqual([file, null])
  }
})
