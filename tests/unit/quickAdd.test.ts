import { describe, expect, it } from 'vitest'
import { emojiFor } from '../../src/emoji'
import { matchingShops, quantityLabel, shopNames, parseQuickAdd, sameName } from '../../src/quickAdd'

describe('ajout rapide', () => {
  it.each([
    ['2 L lait @Lidl', 'Lait', '2 L', 'Lidl'],
    ['2L de lait @lidl', 'Lait', '2 L', 'Lidl'],
    ['@Grand Frais 1,5 kg pommes de terre', 'Pommes de terre', '1,5 kg', 'Grand Frais'],
    ['pommes @grand frais 1 kg', 'Pommes', '1 kg', 'Grand Frais'],
    ['3 paquets de pâtes', 'Pâtes', '3 paquets', ''],
    ["6 bouteilles d'eau", 'Eau', '6 bouteilles', ''],
    ['500 grammes de farine', 'Farine', '500 g', ''],
    ['deux baguettes', 'Baguettes', '2', ''],
    ['yaourts x8', 'Yaourts', '8', ''],
    ['3x tomates', 'Tomates', '3', ''],
    ['beurre 250g @Biocoop', 'Beurre', '250 g', 'Biocoop'],
    ['café @épicerie', 'Café', '', 'Épicerie'],
  ])('%s', (text, name, qty, shop) => expect(parseQuickAdd(text)).toEqual({ name, qty, shop }))

  it.each(['7up', '1664', 'Pizza 4 fromages', 'Lait', 'Gâteau', 'Unité centrale', 'Lentilles'])('laisse « %s » entier', (text) =>
    expect(parseQuickAdd(text)).toEqual({ name: text === '7up' ? '7up' : text, qty: '', shop: '' }))

  it('reprend l’écriture d’un magasin déjà utilisé', () =>
    expect(parseQuickAdd('pain @chez paulette', ['Chez Paulette']).shop).toBe('Chez Paulette'))

  it('rapproche singulier et pluriel', () => {
    expect(sameName('tomate', 'Tomates')).toBe(true)
    expect(sameName('Pomme', 'Pommes de terre')).toBe(false)
  })
})

it.each([
  ['Pommes de terre', '🥔'],
  ['Pommes', '🍎'],
  ['Lait', '🥛'],
  ['Yaourt fraise', '🍶'],
  ['Œufs', '🥚'],
  ['Pâtes', '🍝'],
  ['Ail', '🧄'],
])('icône de %s', (name, emoji) => expect(emojiFor({ name, sectionId: 'divers' })).toBe(emoji))

it('propose Otera parmi les enseignes', () => {
  expect(matchingShops(shopNames([]), 'ote')).toEqual(['Otera'])
  expect(parseQuickAdd('pommes @otera').shop).toBe('Otera')
})

it.each([
  ['5', '×5'], ['x5', '×5'], ['3 x', '×3'], ['1,5', '×1,5'], ['1', ''], ['', ''],
  ['2 L', '2 L'], ['1 kg', '1 kg'], ['3 paquets', '3 paquets'], ['500 g', '500 g'],
])('la quantité « %s » s’affiche « %s »', (qty, label) => expect(quantityLabel(qty)).toBe(label))
