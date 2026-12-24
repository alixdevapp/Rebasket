import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '../../src/i18n'
import { addIngredients, addQuantities, parseIngredients } from '../../src/ingredients'
import { clearedList, newProduct, newWeekChanges, signAdditions } from '../../src/model'

afterEach(() => setLanguage('fr'))

const read = (text: string) => parseIngredients(text).map((item) => [item.name, item.qty])

describe('recette collée', () => {
  it('lit une recette comme on la trouve sur un site', () => {
    expect(read(`Ingrédients (4 personnes) :
      - 200 g de farine tamisée
      • 3 œufs
      ½ citron
      1 ½ l de lait
      2 cuillères à soupe d’huile d’olive
      1 c. à c. de cannelle
      2 gousses d'ail
      1 oignon, émincé
      Une pincée de sel
      Beurre : 50 g
      Quelques feuilles de basilic
      Pour la sauce :
      20 cl de crème fraîche (facultatif)
      sel`)).toEqual([
      ['Farine tamisée', '200 g'], ['Œufs', '3'], ['Citron', '1/2'], ['Lait', '1 1/2 L'], ['Huile d’olive', '2 cuillères à soupe'],
      ['Cannelle', '1 c. à c.'], ['Ail', '2 gousses'], ['Oignon', '1'], ['Sel', '1 pincée'], ['Beurre', '50 g'], ['Feuilles de basilic', ''], ['Crème fraîche', '20 cl'],
    ])
  })

  it('lit les quantités écrites sur leur propre ligne', () =>
    expect(read('200 g\nfarine\n3\noeufs\nsucre')).toEqual([['Farine', '200 g'], ['Oeufs', '3'], ['Sucre', '']]))

  it('sépare une ligne unique par ses virgules', () =>
    expect(read('lait, 2 baguettes, 1,5 kg de riz')).toEqual([['Lait', ''], ['Baguettes', '2'], ['Riz', '1,5 kg']]))

  it('comprend l’anglais et le polonais', () => {
    setLanguage('en')
    expect(read('Ingredients:\n1. 2 cups of flour\na pinch of salt\n3 cloves garlic, chopped\nan onion')).toEqual([
      ['Flour', '2 cups'], ['Salt', '1 pinch'], ['Garlic', '3 cloves'], ['Onion', '1'],
    ])
    setLanguage('pl')
    expect(read('Składniki:\n2 łyżki oleju\nszczypta soli\n3 ząbki czosnku\n0.5 l mleka')).toEqual([
      ['Oleju', '2 łyżki'], ['Soli', '1 szczypta'], ['Czosnku', '3 ząbki'], ['Mleka', '0,5 L'],
    ])
  })

  it('ne garde rien d’un texte vide', () => expect(read(' \n - \n***\n')).toEqual([]))
})

it.each([
  ['200 g', '300 g', '500 g'], ['2', '3', '5'], ['0,5 L', '1 L', '1,5 L'], ['2', '300 g', '2 + 300 g'], ['', '2', '2'], ['2', '', '2'],
])('« %s » et « %s » font « %s »', (a, b, sum) => expect(addQuantities(a, b)).toBe(sum))

it('réutilise les produits connus, et complète ceux qui attendent déjà', () => {
  const waiting = newProduct({ name: 'Farine', qty: '1 kg', inList: true })
  const taken = newProduct({ name: 'Lait', qty: '2 L', inList: true, checked: true })
  const base = newProduct({ name: 'Œufs', qty: '6', inBase: true })
  const items = parseIngredients('2 kg farine\n1 l lait\nœuf\nbasilic')
  const changes = addIngredients([waiting, taken, base], items, (item) => newProduct({ ...item, inList: true }))
  expect(changes.map((p) => [p.name, p.qty, p.inList, p.checked])).toEqual([
    ['Farine', '3 kg', true, false], ['Lait', '1 L', true, false], ['Œufs', '6', true, false], ['Basilic', '', true, false],
  ])
  expect(changes.slice(0, 3).map((p) => p.id)).toEqual([waiting.id, taken.id, base.id])
})

it('« Je m’en occupe » ne vaut que pour ces courses', () => {
  const milk = newProduct({ name: 'Lait', inList: true, inBase: true, reservedBy: 'camille' })
  expect(newWeekChanges([milk])[0].reservedBy).toBe('')
  expect(clearedList([milk])[0].reservedBy).toBe('')
  expect(signAdditions([milk], [{ ...milk, inList: false }], 'alex')[0].reservedBy).toBe('')
})
