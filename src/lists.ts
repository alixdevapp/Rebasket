import { tr } from './i18n'
import { randomId } from './model'
import { readItem, removeItem, writeItem } from './storage'

/** Une liste connue de ce téléphone. */
export interface ListRef {
  id: string
  name: string
  /** Clé d'accès de la liste partagée. `null` : la liste n'est que sur ce téléphone. */
  code: string | null
}

export interface Lists {
  all: ListRef[]
  currentId: string
}

const LISTS_KEY = 'courses.lists'
/** Avant la version 1.5, il n'y avait qu'une liste, et seulement son code. */
const OLD_CODE_KEY = 'courses.code'
const FIRST_ID = 'principale'

/** La première liste garde la clé d'avant la version 1.5 : ses produits n'ont pas à être déplacés. */
export const dataKey = (id: string) => (id === FIRST_ID ? 'courses.data' : `courses.data.${id}`)

export function parseLists(saved: string | null, oldCode: string | null): Lists {
  try {
    const lists: Lists | null = JSON.parse(saved ?? 'null')
    if (lists?.all.length) {
      return lists.all.some((l) => l.id === lists.currentId) ? lists : { ...lists, currentId: lists.all[0].id }
    }
  } catch {
    // Illisible : on repart de la première liste, dont les produits sont toujours là.
  }
  return { all: [{ id: FIRST_ID, name: tr.defaultList, code: oldCode }], currentId: FIRST_ID }
}

export const readLists = () => parseLists(readItem(LISTS_KEY), readItem(OLD_CODE_KEY))

export function writeLists(lists: Lists) {
  writeItem(LISTS_KEY, JSON.stringify(lists))
  if (readItem(OLD_CODE_KEY) !== null) removeItem(OLD_CODE_KEY)
}

export const currentList = (lists: Lists): ListRef => lists.all.find((l) => l.id === lists.currentId)!

export function addList(lists: Lists, name: string, code: string | null = null): Lists {
  const list = { id: randomId(8), name, code }
  return { all: [...lists.all, list], currentId: list.id }
}

export const changeList = (lists: Lists, id: string, change: Partial<Omit<ListRef, 'id'>>): Lists => ({
  ...lists,
  all: lists.all.map((l) => (l.id === id ? { ...l, ...change } : l)),
})

/** Une liste vide et jamais partagée accueille l'invitation. Sinon, elle s'ajoute aux autres. */
export function joinList(lists: Lists, code: string, currentIsEmpty: boolean): Lists {
  const known = lists.all.find((l) => l.code === code)
  if (known) return { ...lists, currentId: known.id }
  const current = currentList(lists)
  return !current.code && currentIsEmpty ? changeList(lists, current.id, { code }) : addList(lists, tr.sharedList, code)
}

/** Il reste toujours au moins une liste. */
export function removeList(lists: Lists, id: string): Lists {
  const all = lists.all.filter((l) => l.id !== id)
  if (!all.length) return lists
  return { all, currentId: lists.currentId === id ? all[0].id : lists.currentId }
}
