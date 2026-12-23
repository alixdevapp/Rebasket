import { describe, expect, it } from 'vitest'
import { addList, changeList, currentList, dataKey, joinList, parseLists, removeList } from '../../src/lists'

const CODE = 'a'.repeat(20)
const OTHER = 'b'.repeat(20)

describe('plusieurs listes', () => {
  it('garde la liste d’avant la version 1.5 comme première, avec son partage et ses produits', () => {
    const lists = parseLists(null, CODE)
    expect(lists.all).toEqual([{ id: 'principale', name: 'Courses', code: CODE }])
    expect(dataKey(currentList(lists).id)).toBe('courses.data')
  })
  it('retrouve une liste même si l’enregistrement est abîmé', () => {
    expect(parseLists('{', null).all).toHaveLength(1)
    const saved = addList(parseLists(null, null), 'Bricolage')
    expect(currentList(parseLists(JSON.stringify({ ...saved, currentId: 'perdue' }), null)).name).toBe('Courses')
  })
  it('ajoute une liste sans toucher aux autres', () => {
    const lists = addList(parseLists(null, CODE), 'Bricolage')
    expect(lists.all.map((l) => [l.name, l.code])).toEqual([['Courses', CODE], ['Bricolage', null]])
    expect(currentList(lists).name).toBe('Bricolage')
  })
  it('rejoint dans la liste vide, sinon à côté, et jamais deux fois', () => {
    const start = parseLists(null, null)
    expect(joinList(start, CODE, true).all).toHaveLength(1)
    const both = joinList(joinList(start, CODE, false), OTHER, true)
    expect(both.all.map((l) => l.code)).toEqual([null, CODE, OTHER])
    const again = joinList(both, CODE, true)
    expect(again.all).toHaveLength(3)
    expect(currentList(again).code).toBe(CODE)
  })
  it('ne retire jamais la dernière liste', () => {
    const lists = changeList(addList(parseLists(null, null), 'Bricolage'), 'principale', { name: 'Maison' })
    const one = removeList(lists, lists.currentId)
    expect(currentList(one).name).toBe('Maison')
    expect(removeList(one, 'principale').all).toHaveLength(1)
  })
})
