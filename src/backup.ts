import type { Card } from './cards'
import { tr } from './i18n'
import { DEFAULT_SECTIONS, newProduct, randomId, type ListState, type Product, type Section } from './model'

export interface SavedList extends ListState {
  name: string
}

/** Le code d'accès des listes partagées n'est pas enregistré : le fichier peut circuler sans les ouvrir. */
export const backupText = (lists: SavedList[], cards: Card[] = [], now = new Date()) =>
  JSON.stringify({ app: 'rebasket', format: 1, date: now.toISOString(), lists, cards })

export const backupName = (now = new Date()) => {
  const two = (n: number) => String(n).padStart(2, '0')
  return `rebasket-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`
}

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,64}$/.test(value)

/** Un fichier peut avoir été modifié : on ne garde que les champs connus, avec le bon type. */
function readProduct(raw: Record<string, unknown>): Product | null {
  if (typeof raw?.name !== 'string' || !raw.name.trim()) return null
  const blank = newProduct({ name: raw.name.trim().slice(0, 120) })
  const known = Object.fromEntries(
    Object.entries(blank).map(([key, value]) => [key, typeof raw[key] === typeof value ? raw[key] : value]),
  ) as unknown as Product
  return {
    ...known,
    name: blank.name,
    id: isId(raw.id) ? raw.id : blank.id,
    image: /^(https:|data:image\/)/.test(known.image) ? known.image : '',
    rating: Math.max(0, Math.min(5, Math.round(known.rating) || 0)),
    comment: known.comment.slice(0, 500),
    price: Math.max(0, Math.min(9999, known.price || 0)),
    tag: known.tag === 'urgent' || known.tag === 'promo' ? known.tag : '',
    // Les profils ne sont pas dans la sauvegarde.
    addedBy: '',
    reservedBy: '',
    meals: Object.fromEntries(
      Object.entries(known.meals ?? {}).filter(([name, qty]) => name.trim() && name.length <= 40 && typeof qty === 'string').slice(0, 50),
    ),
    usualQty: typeof raw.usualQty === 'string' ? raw.usualQty : null,
  }
}

/** Lit un fichier de sauvegarde. `null` : ce n'en est pas un. */
export function parseBackup(text: string): SavedList[] | null {
  try {
    const file = JSON.parse(text)
    if (file?.app !== 'rebasket' || !Array.isArray(file.lists)) return null
    const lists = file.lists.map((list: any): SavedList => {
      const sections: Section[] = (Array.isArray(list.sections) ? list.sections : [])
        .filter((s: any) => isId(s?.id) && typeof s.name === 'string' && s.name)
        .map((s: Section) => ({ id: s.id, name: s.name.slice(0, 40) }))
      const products: Product[] = (Array.isArray(list.products) ? list.products : []).map(readProduct).filter(Boolean)
      const seen = new Set<string>()
      return {
        name: typeof list.name === 'string' && list.name.trim() ? list.name.trim().slice(0, 40) : tr.defaultList,
        sections: sections.length ? sections : DEFAULT_SECTIONS,
        products: products.map((p) => {
          const id = seen.has(p.id) ? randomId() : p.id
          seen.add(id)
          return { ...p, id }
        }),
      }
    })
    return lists.length ? lists : null
  } catch {
    return null
  }
}
