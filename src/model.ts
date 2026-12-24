import { fr } from './i18n/fr'
import { language, tr } from './i18n'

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
  /** Qui s'occupe de le prendre pendant ces courses. Vide si personne ne l'a dit. */
  reservedBy: string
  /** Les repas dont il est un ingrédient, avec la quantité pour chacun. */
  meals: Record<string, string>
  /** La quantité habituelle, à remettre après les courses quand une recette l'a changée. */
  usualQty: string | null
  /** En euros, 0 si on ne le connaît pas. */
  price: number
}

export type ProductTag = '' | 'urgent' | 'promo'

export interface ListState {
  /** Le nom commun d'une liste partagée. Absent si personne ne l'a encore nommée. */
  name?: string
  sections: Section[]
  products: Product[]
}

export type SectionId =
  | 'fruits-legumes' | 'boucherie' | 'frais' | 'boulangerie' | 'epicerie-salee' | 'epicerie-sucree'
  | 'boissons' | 'surgeles' | 'hygiene' | 'maison' | 'divers'

/** Enregistrés en français, quelle que soit la langue : `sectionLabel` les traduit à l'affichage. */
export const DEFAULT_SECTIONS: Section[] = Object.entries(fr.sections).map(([id, name]) => ({ id, name }))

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
    reservedBy: '',
    meals: {},
    usualQty: null,
    price: 0,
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
  reservedBy: saved.reservedBy ?? '',
  meals: saved.meals ?? {},
  usualQty: saved.usualQty ?? null,
  price: saved.price ?? 0,
})

export function emptyState(): ListState {
  return { sections: DEFAULT_SECTIONS, products: [] }
}

export function starterProducts(): Product[] {
  return tr.starter.map(([name, sectionId]) => newProduct({ name, sectionId, inBase: true, inList: true }))
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Le premier rayon qui correspond gagne, donc les cas précis passent avant les généraux. Les trois langues
// sont mélangées : sur une liste commune, chacun écrit dans la sienne. « * » remplace une fin de mot.
const words = (text: string) => text.split(', ')
const KEYWORDS: [SectionId, string[]][] = [
  ['surgeles', words('surgele*, glace, frozen, ice cream, mrozon*, lody')],
  ['hygiene', words('papier toilette, dentifrice, shampo*, savon, gel douche, deodorant, coton, rasoir, couche, mouchoir, ' +
    'toilet paper, toothpaste, toothbrush, soap, shower gel, cotton, razor, diaper, nappy, nappies, tissue, sunscreen, ' +
    'papier toaletowy, papieru toaletowego, pasta do zebow, szczoteczk*, szampon*, mydlo, mydla, zel pod prysznic, plyn do kapieli, dezodorant*, wata, patyczk*, platki kosmetyczne, maszynk*, pieluch*, chusteczk*, krem do')],
  ['maison', words('lessive, liquide vaisselle, eponge, sac poubelle, essuie tout, javel, nettoyant, pile, ampoule, aluminium, ' +
    'washing up liquid, washing powder, laundry, detergent, dishwasher, sponge, bin bag, trash bag, garbage bag, paper towel, kitchen roll, bleach, cleaner, battery, batteries, light bulb, tin foil, cling film, ' +
    'proszek do prania, plyn, gabk*, worki na smieci, recznik*, wybielacz, bateri*, zarowk*, foli*')],
  ['boissons', words('eau, jus, biere, vin, soda, coca, sirop, limonade, boisson, beverages, ' +
    'water, juice, beer, wine, cider, cola, lemonade, drink, woda, wody, sok, soki, piwo, piwa, wino, wina, napoj*, syrop, lemoniad*')],
  ['boulangerie', words('pain, baguette, brioche, croissant, breads, bread, bun, bagel, chleb*, bulk*, bagietk*, rogal*')],
  ['epicerie-sucree', words('chocolat, biscuit, gateau, confiture, miel, sucre, cafe, the, cereale, farine, compote, bonbon, tartiner, sweet snack, sweet spread, breakfasts, spreads, ' +
    'chocolate, cookie, cake, jam, honey, sugar, coffee, tea, cereal, oats, flour, candy, candies, sweets, peanut butter, ' +
    'czekolad*, ciast*, dzem*, miod, miodu, cukier, cukru, cukierk*, kawa, kawy, herbat*, platki, maka, maki, maslo orzechowe')],
  ['epicerie-salee', words('pate, spaghetti, riz, huile, vinaigre, sel, poivre, moutarde, conserve, sauce, chips, lentille, pois chiche, semoule, soupe, thon, ketchup, mayonnaise, pastas, canned, salty snacks, condiments, cereals and potatoes, ' +
    'pasta, noodle, rice, oil, vinegar, salt, black pepper, mustard, crisps, lentil, chickpea, bean, soup, tuna, spice, ' +
    'makaron*, ryz, ryzu, olej*, oliwa, oliwy, ocet, sol, soli, pieprz*, musztard*, sos, sosy, chipsy, kasz*, soczewic*, ciecierzyc*, zup*, tunczyk*, majonez*, przypraw*, konserw*, koncentrat*')],
  ['boucherie', words('poulet, boeuf, porc, veau, dinde, jambon, steak, saucisse, lardon, poisson, saumon, cabillaud, crevette, viande, meats, seafood, ' +
    'chicken, beef, pork, turkey, lamb, ham, bacon, sausage, meat, fish, salmon, cod, shrimp, prawn, ' +
    'kurczak*, wolow*, wieprz*, cielec*, indyk*, szynk*, kielbas*, parowk*, boczek, boczku, mieso, miesa, schab*, ryba, ryby, losos*, dorsz*, sledz*, krewetk*')],
  ['frais', words('lait, yaourt, fromage, beurre, creme, oeuf, mozzarella, comte, emmental, camembert, dairies, cheeses, eggs, ' +
    'milk, yogurt, yoghurt, cheese, butter, cream, egg, mleko, mleka, jogurt*, ser, sera, sery, serek, serki, twarog*, maslo, masla, smietan*, jaj*, kefir*')],
  ['fruits-legumes', words('pomme, banane, poire, orange, citron, clementine, fraise, raisin, kiwi, avocat, tomate, salade, carotte, courgette, aubergine, poivron, oignon, ail, champignon, concombre, poireau, brocoli, chou, epinard, haricot, persil, fresh fruits, fresh vegetables, ' +
    'fruit, vegetable, apple, banana, pear, lemon, lime, strawberry, strawberries, grape, avocado, tomato, lettuce, salad, carrot, zucchini, eggplant, pepper, onion, garlic, mushroom, cucumber, leek, broccoli, cabbage, spinach, potato, parsley, ' +
    'owoc*, warzyw*, jablk*, jablek, banan*, gruszk*, pomarancz*, cytryn*, mandarynk*, truskaw*, malin*, winogron*, awokado, pomidor*, salat*, marchew*, cukini*, baklazan*, papryk*, cebul*, czosnek, czosnku, pieczark*, ogorek, ogork*, por, pory, brokul*, kapust*, szpinak*, fasol*, ziemniak*, pietruszk*, burak*, sliwk*, arbuz*')],
]

const EXCEPTIONS: [RegExp, SectionId][] = [
  [/^pommes? de terre\b|\bsweet potato|\bgreen beans?\b/, 'fruits-legumes'],
  [/\bsauce tomate\b|\bconcentre de tomate/, 'epicerie-salee'],
  [/\bcreme (dessert|fraiche)\b/, 'frais'],
  [/\blait de (coco|corps)\b|\bcoconut milk\b|\bmleko kokosowe\b/, 'epicerie-salee'],
  [/\bdish soap\b/, 'maison'],
]

const KEYWORD_PATTERNS = KEYWORDS.map(([id, list]) => ({
  id,
  pattern: new RegExp(`(^| )(${list.map((w) => w.replace('*', '[a-z]*')).join('|')})(s|x|es)?( |$)`),
}))

export function guessSection(name: string, categories: string[] = []): string {
  const label = normalize(name)
  for (const [pattern, id] of EXCEPTIONS) if (pattern.test(label)) return id
  for (const text of [label, normalize(categories.map((c) => c.replace(/^\w\w:/, '')).join(' | '))]) {
    if (!text) continue
    const found = KEYWORD_PATTERNS.find(({ pattern }) => pattern.test(text))
    if (found) return found.id
  }
  return 'divers'
}

/** Regroupe par rayon, dans l'ordre du magasin. Un rayon supprimé ne fait pas disparaître ses produits. */
export function groupBySection(products: Product[], sections: Section[]): { section: Section; products: Product[] }[] {
  const known = new Set(sections.map((s) => s.id))
  const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, language)
  return [
    ...sections.map((section) => ({ section, products: products.filter((p) => p.sectionId === section.id) })),
    { section: { id: '', name: tr.noSection }, products: products.filter((p) => !known.has(p.sectionId)) },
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
    if (!shops.has(id)) shops.set(id, { section: { id, name: p.shop || tr.noShop }, products: [] })
    shops.get(id)!.products.push(p)
  }
  return [...shops.values()].sort(
    (a, b) => Number(!a.section.id) - Number(!b.section.id) || a.section.name.localeCompare(b.section.name, language),
  )
}

/** Un produit coché vient d'être acheté : il compte une fois de plus, et n'est plus urgent. */
function countPurchase(p: Product): Product {
  if (!p.inList || !p.checked) return p
  return { ...p, bought: p.bought + 1, tag: p.tag === 'urgent' ? '' : p.tag }
}

/** Les quantités ajoutées par une recette ne valent que pour ces courses. */
export const withUsualQty = (p: Product): Product => (p.usualQty === null ? p : { ...p, qty: p.usualQty, usualQty: null })

/** Ce qui change pour vider la liste, en gardant les produits et la base. */
export const clearedList = (products: Product[]): Product[] =>
  products.filter((p) => p.inList).map((p) => ({ ...withUsualQty(countPurchase(p)), inList: false, checked: false, reservedBy: '' }))

/** Achetés au moins deux fois sans être dans la base, du plus fréquent au moins fréquent. */
export const oftenBought = (products: Product[]): Product[] =>
  products
    .filter((p) => p.bought >= 2 && !p.inBase)
    .sort((a, b) => b.bought - a.bought || a.name.localeCompare(b.name, language))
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
      const next = countPurchase(p)
      return { ...(missed ? next : withUsualQty(next)), inList: p.inBase || missed, checked: false, addedBy: missed ? p.addedBy : '', reservedBy: '' }
    })
    .filter((next, i) => next.inList !== products[i].inList || next.checked !== products[i].checked || !!products[i].reservedBy)
}

/** Note qui met un produit dans la liste. Le modifier ou le cocher ensuite n'y change rien. */
export function signAdditions(changed: Product[], before: Product[], me: string): Product[] {
  const wasInList = new Set(before.filter((p) => p.inList).map((p) => p.id))
  return changed.map((p) => (p.inList && !wasInList.has(p.id) ? { ...p, addedBy: me, reservedBy: '' } : p))
}

export function search(products: Product[], query: string): Product[] {
  const q = normalize(query)
  if (!q) return products
  return products.filter((p) => normalize(`${p.name} ${p.brand}`).includes(q))
}
