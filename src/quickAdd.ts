import { language, tr } from './i18n'
import { normalize } from './model'

export interface QuickAdd {
  name: string
  qty: string
  shop: string
}

const SHOPS = [
  'Aldi', 'Auchan', 'Biocoop', 'Carrefour', 'Carrefour City', 'Carrefour Market', 'Casino', 'Cora', 'Franprix',
  'Grand Frais', 'Intermarché', 'La Vie Claire', 'Leader Price', 'Leclerc', 'Lidl', 'Match', 'Monoprix',
  'Naturalia', 'Netto', 'Otera', 'Picard', 'Super U', 'Hyper U',
]

// Les trois langues sont comprises partout : on écrit parfois dans une autre langue que celle de l'app.

/** Écriture courte des unités de mesure. Les autres (paquets, boîtes…) restent comme on les a tapées. */
const MEASURES: Record<string, string> = {
  kg: 'kg', kilo: 'kg', kilos: 'kg', g: 'g', gr: 'g', gramme: 'g', grammes: 'g',
  l: 'L', litre: 'L', litres: 'L', cl: 'cl', ml: 'ml',
  kilogramme: 'kg', kilogrammes: 'kg', gram: 'g', grams: 'g', liter: 'L', liters: 'L', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', oz: 'oz',
  kilogram: 'kg', kilogramy: 'kg', kilogramów: 'kg', gramy: 'g', gramów: 'g', litr: 'L', litry: 'L', litrów: 'L',
}
const CONTAINERS =
  'paquets?|bo[iî]tes?|bouteilles?|sachets?|sacs?|pots?|packs?|tranches?|barquettes?|briques?|lots?|bottes?|filets?|bocal|bocaux|tablettes?|douzaines?|plaquettes?|rouleaux|rouleau' +
  '|bottles?|packets?|bags?|box|boxes|cans?|tins?|jars?|cartons?|slices?|bunch|bunches|loaf|loaves|rolls?|tubs?|dozen' +
  '|paczk[aię]|paczek|opakowania?|opakowań|opakowanie|butelk[aię]|butelek|słoiki?|słoików|puszk[aię]|puszek|kartony?|kartonów|worek|worki|torebk[aię]|torebek' +
  '|plastry|plastrów|plasterki|plasterków|kostk[aię]|kostek|pęczek|pęczki|bochenek|bochenki|rolk[aię]|rolek|sztuk[ai]?|szt\\.?' +
  // Les mesures des recettes.
  '|cuill[eè]res? [àa] (?:soupe|caf[ée]|th[ée])|cuill[eè]res?|c\\.? ?[àa] ?[sc]\\.?|cs|cc|gousses?|pinc[ée]es?|brins?|branches?|feuilles?|verres?|tasses?|cubes?' +
  '|tablespoons?|teaspoons?|tbsp\\.?|tsp\\.?|cups?|cloves?|pinch|pinches|sprigs?|leaves|sticks?' +
  '|łyż(?:ka|ki|kę|ek)|łyżecz(?:ka|ki|kę|ek)|szklan(?:ka|ki|kę|ek)|ząb(?:ek|ki|ków)|szczypt[aęy]|gałąz(?:ka|ki|kę|ek)|liś(?:ć|cie|ci)|garś(?:ć|cie|ci)'
const NUMBER_WORDS: Record<string, string> = {
  un: '1', une: '1', deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10',
  one: '1', two: '2', three: '3', four: '4', five: '5', seven: '7', eight: '8', nine: '9', ten: '10',
  jeden: '1', jedna: '1', jedno: '1', dwa: '2', dwie: '2', trzy: '3', cztery: '4', pięć: '5', sześć: '6', siedem: '7', osiem: '8', dziewięć: '9', dziesięć: '10',
}

const NUMBER = String.raw`\d+(?:[.,/]\d+| \d/\d)?`
const UNIT = `${Object.keys(MEASURES).sort((a, b) => b.length - a.length).join('|')}|${CONTAINERS}`
const OF = String.raw`(?:\s+(?:of\s+|de\s+la\s+|de\s+l['’]\s*|de\s+|du\s+|des\s+)|\s+d['’]\s*|\s+)`

const LEADING_UNIT = new RegExp(String.raw`^(${NUMBER}|${Object.keys(NUMBER_WORDS).join('|')})\s*(${UNIT})${OF}(.+)$`, 'i')
const LEADING_COUNT = new RegExp(String.raw`^(${NUMBER}|${Object.keys(NUMBER_WORDS).join('|')})(?:\s*x)?\s+(.+)$`, 'i')
const TRAILING_UNIT = new RegExp(String.raw`^(.+?)\s+(${NUMBER})\s*(${UNIT})$`, 'i')
const TRAILING_COUNT = /^(.+?)\s+(?:x\s*(\d+)|(\d+)\s*x)$/i

/** Une quantité seule, sans produit. */
export const MEASURED = new RegExp(`^${NUMBER}\\s*(?:${UNIT})?$`, 'i')

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

function quantity(number: string, unit = ''): string {
  const value = NUMBER_WORDS[number.toLowerCase()] ?? (language === 'en' ? number.replace(',', '.') : number.replace('.', ','))
  return unit ? `${value} ${MEASURES[unit.toLowerCase()] ?? unit.toLowerCase()}` : value
}

const COUNT = /^x?\s*(\d+(?:[.,]\d+)?)\s*x?$/i

/** « 5 » s'affiche « ×5 ». Avec une unité, comme « 2 L », rien ne change. Un seul ne se précise pas. */
export function quantityLabel(qty: string): string {
  const count = COUNT.exec(qty.trim())?.[1]
  if (!count) return qty.trim()
  return countOf(qty) === 1 ? '' : `×${count}`
}

/** 5 pour « 5 » ou « x5 », `null` pour « 2 L ». */
export function countOf(qty: string): number | null {
  const count = COUNT.exec(qty.trim())?.[1]
  return count ? Number(count.replace(',', '.')) : null
}

function splitQuantity(text: string): { name: string; qty: string } {
  let m = LEADING_UNIT.exec(text)
  if (m) return { name: m[3], qty: quantity(m[1], m[2]) }
  m = LEADING_COUNT.exec(text)
  if (m) return { name: m[2], qty: quantity(m[1]) }
  m = TRAILING_UNIT.exec(text)
  if (m) return { name: m[1], qty: quantity(m[2], m[3]) }
  m = TRAILING_COUNT.exec(text)
  if (m) return { name: m[1], qty: m[2] ?? m[3] }
  return { name: text, qty: '' }
}

/** Les magasins déjà utilisés d'abord, puis les enseignes courantes. */
export function shopNames(used: string[]): string[] {
  const seen = new Set<string>()
  return [...used, ...SHOPS, tr.market].filter((shop) => shop && !seen.has(normalize(shop)) && seen.add(normalize(shop)))
}

/** Les magasins qui contiennent ce texte, en commençant par ceux dont le nom débute ainsi. */
export function matchingShops(shops: string[], typed: string): string[] {
  const start = normalize(typed)
  const found = shops.filter((shop) => normalize(shop).includes(start))
  return [...found.filter((shop) => normalize(shop).startsWith(start)), ...found.filter((shop) => !normalize(shop).startsWith(start))]
}

function splitShop(text: string, shops: string[]): { rest: string; shop: string } {
  const at = /(^|\s)@\s*(?=\S)/.exec(text)
  if (!at) return { rest: text.replace(/(^|\s)@\s*$/, ''), shop: '' }
  const before = text.slice(0, at.index)
  const after = text.slice(at.index + at[0].length)
  const words = after.split(/\s+/)
  // « @Grand Frais » : on prend le nom connu le plus long, sinon un seul mot.
  for (let n = Math.min(words.length, 4); n > 0; n--) {
    const known = shops.find((shop) => normalize(shop) === normalize(words.slice(0, n).join(' ')))
    if (known) return { rest: `${before} ${words.slice(n).join(' ')}`, shop: known }
  }
  return { rest: `${before} ${words.slice(1).join(' ')}`, shop: capitalize(words[0]) }
}

/** « 2 L lait @Lidl » donne le nom « Lait », la quantité « 2 L » et le magasin « Lidl ». */
export function parseQuickAdd(text: string, usedShops: string[] = []): QuickAdd {
  const { rest, shop } = splitShop(text, shopNames(usedShops))
  const { name, qty } = splitQuantity(rest.trim().replace(/\s+/g, ' '))
  return { name: capitalize(name), qty, shop }
}

/** Le début de magasin en cours de frappe après « @ », ou `null`. */
export function shopBeingTyped(text: string): string | null {
  return /(?:^|\s)@([^@]*)$/.exec(text)?.[1] ?? null
}

/** Compare deux noms sans tenir compte des accents ni du pluriel. */
export function sameName(a: string, b: string): boolean {
  const key = (text: string) => normalize(text).replace(/(\w{2,})[sx]\b/g, '$1')
  return key(a) === key(b)
}
