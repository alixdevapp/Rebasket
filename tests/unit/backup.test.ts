import { describe, expect, it } from 'vitest'
import { backupName, backupText, parseBackup } from '../../src/backup'
import { DEFAULT_SECTIONS, newProduct } from '../../src/model'

describe('sauvegarde', () => {
  it('rend les listes telles quelles, sauf qui a ajouté quoi', () => {
    const lait = newProduct({ name: 'Lait', rating: 4, comment: 'Demi-écrémé', inBase: true, image: 'data:image/jpeg;base64,AA', bought: 3 })
    const lists = [{ name: 'Courses', sections: DEFAULT_SECTIONS, products: [{ ...lait, addedBy: 'alex' }] }]
    expect(parseBackup(backupText(lists))).toEqual([{ ...lists[0], products: [lait] }])
  })
  it('refuse un autre fichier', () => {
    for (const text of ['', '{}', '[]', 'null', '{"app":"rebasket"}', '{"app":"rebasket","lists":[]}', '{"app":"rebasket","lists":[null]}']) {
      expect(parseBackup(text)).toBeNull()
    }
  })
  it('écarte les valeurs du mauvais type et les adresses dangereuses', () => {
    const text = JSON.stringify({ app: 'rebasket', lists: [{ name: 3, products: [
      { id: 'a/b', name: 'Pain', rating: 99, shop: {}, image: 'javascript:alert(1)', tag: 'x', autre: 1 }, { name: '' }, null,
      { id: 'x', name: 'A' }, { id: 'x', name: 'B' },
    ] }] })
    const [list] = parseBackup(text)!
    expect(list.name).toBe('Courses')
    expect(list.products[0]).toMatchObject({ name: 'Pain', rating: 5, shop: '', image: '', tag: '' })
    expect(list.products[0]).not.toHaveProperty('autre')
    expect(new Set(list.products.map((p) => p.id)).size).toBe(3)
    expect(list.products[0].id).toMatch(/^[a-z0-9]{20}$/)
  })
  it('date le fichier', () => expect(backupName(new Date(2026, 0, 5))).toBe('rebasket-2026-01-05.json'))
})
