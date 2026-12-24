import { afterEach, expect, it } from 'vitest'
import { backupText, parseBackup } from '../../src/backup'
import { setLanguage } from '../../src/i18n'
import { newProduct } from '../../src/model'
import { estimate, euros, lineTotal, parsePrice, priceText } from '../../src/prices'

afterEach(() => setLanguage('fr'))

it.each([
  ['1,20', 1.2], ['1.2 €', 1.2], ['3', 3], ['3,', 3], ['', 0], [',5', 0.5], ['1,999', 2], ['99999', 9999], ['abc', null], ['1,2,3', null], ['-4', null],
])('le prix « %s » vaut %s', (text, price) => expect(parsePrice(text)).toBe(price))

it('écrit les prix dans la langue', () => {
  expect([priceText(1.2), priceText(0), priceText(1234.5)]).toEqual(['1,20', '', '1234,50'])
  setLanguage('en')
  expect([priceText(1.2), euros(1.2)]).toEqual(['1.20', '€1.20'])
})

it('multiplie par le nombre, pas par le poids', () => {
  expect(lineTotal({ price: 1.5, qty: '4' })).toBe(6)
  expect(lineTotal({ price: 1.5, qty: 'x2' })).toBe(3)
  expect(lineTotal({ price: 1.5, qty: '500 g' })).toBe(1.5)
  expect(lineTotal({ price: 1.5, qty: '' })).toBe(1.5)
})

it('estime la liste, et compte ce qui n’a pas de prix', () => {
  const list = [
    newProduct({ name: 'Lait', price: 0.1, qty: '3', checked: true }), newProduct({ name: 'Riz', price: 2.45 }), newProduct({ name: 'Sel' }),
  ]
  expect(estimate(list)).toEqual({ total: 2.75, taken: 0.3, unknown: 1 })
  expect(estimate([newProduct({ name: 'Sel' })])).toBeNull()
})

it('la sauvegarde garde les prix valables', () => {
  const text = backupText([{ name: 'A', sections: [], products: [newProduct({ name: 'Riz', price: 2.45 })] }])
  expect(parseBackup(text)![0].products[0].price).toBe(2.45)
  expect(parseBackup(text.replace('2.45', '-3'))![0].products[0].price).toBe(0)
  expect(parseBackup(text.replace('2.45', '"x"'))![0].products[0].price).toBe(0)
})
