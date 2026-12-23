export interface Section {
  id: string
  name: string
}

export interface Product {
  id: string
  name: string
  sectionId: string
  /** Fait partie de ce qu'on achète chaque semaine. */
  inBase: boolean
  /** Est dans la liste en cours. */
  inList: boolean
  /** Est déjà dans le caddie. */
  checked: boolean
  qty: string
  brand: string
  barcode: string
  image: string
  /** 0 = pas encore noté, sinon 1 à 5. */
  rating: number
  comment: string
  /** Où on l'achète. Vide si peu importe. */
  shop: string
  /** Qui l'a mis dans la liste en cours. Vide s'il vient de la base ou si la liste n'est pas partagée. */
  addedBy: string
  /** Nombre de fois où il a été pris, compté quand la liste se vide ou change de semaine. */
  bought: number
  tag: ProductTag
}

export type ProductTag = '' | 'urgent' | 'promo'

export interface ListState {
  /** Le nom commun d'une liste partagée. Absent si personne ne l'a encore nommée. */
  name?: string
  sections: Section[]
  products: Product[]
}

export const DEFAULT_SECTIONS: Section[] = [
  { id: 'fruits-legumes', name: 'Fruits et légumes' },
  { id: 'boucherie', name: 'Viande et poisson' },
  { id: 'frais', name: 'Frais et crémerie' },
  { id: 'boulangerie', name: 'Boulangerie' },
  { id: 'epicerie-salee', name: 'Épicerie salée' },
  { id: 'epicerie-sucree', name: 'Épicerie sucrée' },
  { id: 'boissons', name: 'Boissons' },
  { id: 'surgeles', name: 'Surgelés' },
  { id: 'hygiene', name: 'Hygiène' },
  { id: 'maison', name: 'Entretien et maison' },
  { id: 'divers', name: 'Divers' },
]

const STARTER: [string, string][] = [
  ['Bananes', 'fruits-legumes'],
  ['Pommes', 'fruits-legumes'],
  ['Tomates', 'fruits-legumes'],
  ['Salade', 'fruits-legumes'],
  ['Pommes de terre', 'fruits-legumes'],
  ['Oignons', 'fruits-legumes'],
  ['Poulet', 'boucherie'],
  ['Jambon', 'boucherie'],
  ['Lait', 'frais'],
  ['Œufs', 'frais'],
  ['Beurre', 'frais'],
  ['Yaourts', 'frais'],
  ['Fromage râpé', 'frais'],
  ['Pain', 'boulangerie'],
  ['Pâtes', 'epicerie-salee'],
  ['Riz', 'epicerie-salee'],
  ['Café', 'epicerie-sucree'],
  ['Eau', 'boissons'],
  ['Papier toilette', 'hygiene'],
  ['Liquide vaisselle', 'maison'],
]

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

/** Identifiant aléatoire. Celui d'une liste partagée lui sert aussi de clé d'accès. */
export function randomId(length = 20): string {
  let id = ''
  while (id.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      // On écarte les octets qui favoriseraient certaines lettres.
      if (byte < ALPHABET.length * 8 && id.length < length) id += ALPHABET[byte % ALPHABET.length]
    }
  }
  return id
}

export function newProduct(fields: Partial<Product> & { name: string }): Product {
  return {
    id: randomId(),
    sectionId: guessSection(fields.name),
    inBase: false,
    inList: false,
    checked: false,
    qty: '',
    brand: '',
    barcode: '',
    image: '',
    rating: 0,
    comment: '',
    shop: '',
    addedBy: '',
    bought: 0,
    tag: '',
    ...fields,
  }
}

/** Les produits enregistrés par une ancienne version n'ont pas tous les champs. */
export const completeProduct = (saved: Product): Product => ({
  ...saved,
  shop: saved.shop ?? '',
  addedBy: saved.addedBy ?? '',
  bought: saved.bought ?? 0,
  tag: saved.tag ?? '',
})

export function emptyState(): ListState {
  return { sections: DEFAULT_SECTIONS, products: [] }
}

export function starterProducts(): Product[] {
  return STARTER.map(([name, sectionId]) => newProduct({ name, sectionId, inBase: true, inList: true }))
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Le premier rayon qui correspond gagne, donc les cas précis passent avant les généraux.
const KEYWORDS: [string, string[]][] = [
  ['surgeles', ['surgele', 'glace', 'frozen', 'ice cream']],
  ['hygiene', ['papier toilette', 'dentifrice', 'shampo', 'savon', 'gel douche', 'deodorant', 'coton', 'rasoir', 'couche', 'mouchoir']],
  ['maison', ['lessive', 'liquide vaisselle', 'eponge', 'sac poubelle', 'essuie tout', 'javel', 'nettoyant', 'pile', 'ampoule', 'aluminium']],
  ['boissons', ['eau', 'jus', 'biere', 'vin', 'soda', 'coca', 'sirop', 'limonade', 'boisson', 'beverages']],
  ['boulangerie', ['pain', 'baguette', 'brioche', 'croissant', 'breads']],
  ['epicerie-sucree', ['chocolat', 'biscuit', 'gateau', 'confiture', 'miel', 'sucre', 'cafe', 'the', 'cereale', 'farine', 'compote', 'bonbon', 'tartiner', 'sweet', 'breakfasts', 'spreads']],
  ['epicerie-salee', ['pate', 'spaghetti', 'riz', 'huile', 'vinaigre', 'sel', 'poivre', 'moutarde', 'conserve', 'sauce', 'chips', 'lentille', 'pois chiche', 'semoule', 'soupe', 'thon', 'ketchup', 'mayonnaise', 'pastas', 'canned', 'salty snacks', 'condiments', 'cereals and potatoes']],
  ['boucherie', ['poulet', 'boeuf', 'porc', 'veau', 'dinde', 'jambon', 'steak', 'saucisse', 'lardon', 'poisson', 'saumon', 'cabillaud', 'crevette', 'viande', 'meats', 'seafood']],
  ['frais', ['lait', 'yaourt', 'fromage', 'beurre', 'creme', 'oeuf', 'mozzarella', 'comte', 'emmental', 'camembert', 'dairies', 'cheeses', 'eggs']],
  ['fruits-legumes', ['pomme', 'banane', 'poire', 'orange', 'citron', 'clementine', 'fraise', 'raisin', 'kiwi', 'avocat', 'tomate', 'salade', 'carotte', 'courgette', 'aubergine', 'poivron', 'oignon', 'ail', 'champignon', 'concombre', 'poireau', 'brocoli', 'chou', 'epinard', 'haricot', 'persil', 'fresh fruits', 'fresh vegetables']],
]

const EXCEPTIONS: [RegExp, string][] = [
  [/^pommes? de terre\b/, 'fruits-legumes'],
  [/\bsauce tomate\b|\bconcentre de tomate/, 'epicerie-salee'],
  [/\bcreme (dessert|fraiche)\b/, 'frais'],
  [/\blait de (coco|corps)\b/, 'epicerie-salee'],
]

export function guessSection(name: string, categories: string[] = []): string {
  const label = normalize(name)
  for (const [pattern, id] of EXCEPTIONS) if (pattern.test(label)) return id
  for (const text of [label, normalize(categories.map((c) => c.replace(/^\w\w:/, '')).join(' | '))]) {
    if (!text) continue
    for (const [id, words] of KEYWORDS) {
      if (words.some((w) => new RegExp(`(^| )${w}(s|x|es)?( |$)`).test(text))) return id
    }
  }
  return 'divers'
}

/** Regroupe par rayon, dans l'ordre du magasin. Un rayon supprimé ne fait pas disparaître ses produits. */
export function groupBySection(products: Product[], sections: Section[]): { section: Section; products: Product[] }[] {
  const known = new Set(sections.map((s) => s.id))
  const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, 'fr')
  return [
    ...sections.map((section) => ({ section, products: products.filter((p) => p.sectionId === section.id) })),
    { section: { id: '', name: 'Sans rayon' }, products: products.filter((p) => !known.has(p.sectionId)) },
  ]
    .filter((group) => group.products.length > 0)
    .map((group) => ({ ...group, products: group.products.sort(byName) }))
}

/**
 * Regroupe par magasin, par ordre alphabétique, et suit l'ordre des rayons dans chacun.
 * Ce qui s'achète n'importe où vient à la fin.
 */
export function groupByShop(products: Product[], sections: Section[]): { section: Section; products: Product[] }[] {
  const shops = new Map<string, { section: Section; products: Product[] }>()
  for (const p of groupBySection(products, sections).flatMap((group) => group.products)) {
    // « lidl » et « Lidl » sont le même magasin.
    const id = normalize(p.shop)
    if (!shops.has(id)) shops.set(id, { section: { id, name: p.shop || 'Sans magasin' }, products: [] })
    shops.get(id)!.products.push(p)
  }
  return [...shops.values()].sort(
    (a, b) => Number(!a.section.id) - Number(!b.section.id) || a.section.name.localeCompare(b.section.name, 'fr'),
  )
}

/** Un produit coché vient d'être acheté : il compte une fois de plus, et n'est plus urgent. */
function countPurchase(p: Product): Product {
  if (!p.inList || !p.checked) return p
  return { ...p, bought: p.bought + 1, tag: p.tag === 'urgent' ? '' : p.tag }
}

/** Ce qui change pour vider la liste, en gardant les produits et la base. */
export const clearedList = (products: Product[]): Product[] =>
  products.filter((p) => p.inList).map((p) => ({ ...countPurchase(p), inList: false, checked: false }))

/** Achetés au moins deux fois sans être dans la base, du plus fréquent au moins fréquent. */
export const oftenBought = (products: Product[]): Product[] =>
  products
    .filter((p) => p.bought >= 2 && !p.inBase)
    .sort((a, b) => b.bought - a.bought || a.name.localeCompare(b.name, 'fr'))
    .slice(0, 8)

export const urgentFirst = (products: Product[]): Product[] =>
  [...products].sort((a, b) => Number(b.tag === 'urgent') - Number(a.tag === 'urgent'))

/**
 * Ce qui change pour repartir sur une nouvelle semaine : la base revient entière, les achats
 * ponctuels déjà faits sortent, et ceux qu'on n'a pas trouvés restent.
 */
export function newWeekChanges(products: Product[]): Product[] {
  return products
    .map((p) => {
      const missed = p.inList && !p.checked
      return { ...countPurchase(p), inList: p.inBase || missed, checked: false, addedBy: missed ? p.addedBy : '' }
    })
    .filter((next, i) => next.inList !== products[i].inList || next.checked !== products[i].checked)
}

/** Note qui met un produit dans la liste. Le modifier ou le cocher ensuite n'y change rien. */
export function signAdditions(changed: Product[], before: Product[], me: string): Product[] {
  const wasInList = new Set(before.filter((p) => p.inList).map((p) => p.id))
  return changed.map((p) => (p.inList && !wasInList.has(p.id) ? { ...p, addedBy: me } : p))
}

export function search(products: Product[], query: string): Product[] {
  const q = normalize(query)
  if (!q) return products
  return products.filter((p) => normalize(`${p.name} ${p.brand}`).includes(q))
}
