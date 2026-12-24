import { expect, it } from 'vitest'
import { backupText, parseBackup } from '../../src/backup'
import { addIngredients } from '../../src/ingredients'
import { mealsOf, saveMeal } from '../../src/meals'
import { clearedList, newProduct, newWeekChanges, type Product } from '../../src/model'

const create = (item: { name: string }) => newProduct(item)
const apply = (products: Product[], changes: Product[]) => [
  ...products.map((p) => changes.find((c) => c.id === p.id) ?? p), ...changes.filter((c) => !products.some((p) => p.id === c.id)),
]
const show = (products: Product[]) => mealsOf(products).map((m) => `${m.name}: ${m.ingredients.map((i) => `${i.product.name} ${i.qty}`.trim()).join(', ')}`)

it('enregistre, modifie, renomme et supprime un repas sans perdre les produits', () => {
  let products = [newProduct({ name: 'Œufs', qty: '6', inBase: true })]
  products = apply(products, saveMeal(products, null, 'Crêpes', [{ name: 'œuf', qty: '3' }, { name: 'Farine', qty: '250 g' }], create))
  expect(show(products)).toEqual(['Crêpes: Farine 250 g, Œufs 3'])
  expect(products.map((p) => [p.name, p.qty, p.inList])).toEqual([['Œufs', '6', false], ['Farine', '', false]])

  products = apply(products, saveMeal(products, null, 'Omelette', [{ name: 'Œufs', qty: '5' }], create))
  products = apply(products, saveMeal(products, 'Crêpes', 'Gaufres', [{ name: 'Farine', qty: '300 g' }, { name: 'Lait', qty: '' }], create))
  expect(show(products)).toEqual(['Gaufres: Farine 300 g, Lait', 'Omelette: Œufs 5'])

  // Un deuxième repas du même nom complète le premier.
  products = apply(products, saveMeal(products, null, 'omelettes', [{ name: 'Fromage', qty: '' }], create))
  expect(show(products)).toEqual(['Gaufres: Farine 300 g, Lait', 'Omelette: Fromage, Œufs 5'])

  products = apply(products, saveMeal(products, 'Gaufres', 'Gaufres', [], create))
  expect(show(products)).toEqual(['Omelette: Fromage, Œufs 5'])
  expect(products).toHaveLength(4)
})

it('rend la quantité habituelle après les courses', () => {
  const eggs = newProduct({ name: 'Œufs', qty: '6', inBase: true, inList: true })
  const [once] = addIngredients([eggs], [{ name: 'Œufs', qty: '3', shop: '' }], create)
  const [twice] = addIngredients([once], [{ name: 'Œufs', qty: '2', shop: '' }], create)
  expect([twice.qty, twice.usualQty]).toEqual(['11', '6'])
  expect(newWeekChanges([{ ...twice, checked: true }])[0]).toMatchObject({ qty: '6', usualQty: null, inList: true })
  expect(clearedList([twice])[0]).toMatchObject({ qty: '6', usualQty: null })
  // Pas trouvé cette semaine : il en faut toujours autant.
  expect(newWeekChanges([twice])).toEqual([])
})

it('la sauvegarde garde les repas, et écarte ce qui n’en est pas un', () => {
  const products = [newProduct({ name: 'Riz', meals: { Risotto: '300 g' } })]
  const text = backupText([{ name: 'A', sections: [], products }])
  expect(show(parseBackup(text)![0].products)).toEqual(['Risotto: Riz 300 g'])
  expect(parseBackup(text.replace('"300 g"', '5'))![0].products[0].meals).toEqual({})
  expect(parseBackup(text.replace('{"Risotto":"300 g"}', 'null'))![0].products[0].meals).toEqual({})
})
