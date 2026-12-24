import { expect, it } from 'vitest'
import { backupText, parseBackup } from '../../src/backup'
import { guessFormat, mergeCards, newCard, parseCards } from '../../src/cards'

it('un numéro tapé prend le format qui lui correspond', () => {
  expect(guessFormat('3017620422003')).toBe('ean_13')
  expect(guessFormat('036000291452')).toBe('upc_a')
  expect(guessFormat('96385074')).toBe('ean_8')
  expect(guessFormat('3017620422004')).toBe('code_128')
  expect(newCard('Lidl', 'ABC', 'unknown').format).toBe('code_128')
  expect(newCard('Lidl', 'ABC', 'qr_code').format).toBe('qr_code')
})

it('les cartes suivent la sauvegarde, sans doublon ni donnée abîmée', () => {
  const card = newCard(' Lidl ', '123456', 'itf')
  const text = backupText([{ name: 'A', sections: [], products: [] }], [card])
  expect(parseBackup(text)).toHaveLength(1)
  const read = parseCards(JSON.parse(text).cards)
  expect(read).toMatchObject([{ name: 'Lidl', code: '123456', format: 'itf' }])
  expect(mergeCards([card], read)).toEqual([card])
  expect(mergeCards([], read)).toEqual(read)
  expect(parseCards([null, 3, { name: 'x' }, { name: '', code: '1' }, { name: 'x', code: 5 }])).toEqual([])
  expect(parseCards(undefined)).toEqual([])
})
