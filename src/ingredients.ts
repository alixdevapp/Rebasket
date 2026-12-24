import type { Product } from './model'
import { MEASURED, parseQuickAdd, sameName, type QuickAdd } from './quickAdd'

const MAX_LINES = 100
const FRACTIONS: Record<string, string> = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4' }

const HEADING = /:$|^(ingr[ée]dients?|sk[łl]adniki)\b/i
const BULLET = /^(?:[-–—•·*▪◦●○□☐☑✓✔]\s*|\d{1,2}[.)]\s+|\[[ x]?\]\s*)+/i
/** « Quelques feuilles », « un peu de sel » : la recette ne donne pas de vraie quantité. */
const VAGUE = /^(?:quelques|un peu (?:de |d['’])|some|a few|a little|kilka|trochę|odrobina)\s*/i
/** « Pincée de sel », « a clove of garlic » : il y en a une. */
const SINGLE = /^(?:an?\s+|(?=(?:pinc[ée]e|gousse|pinch|clove|szczypta|ząbek)\s))/i

function cleanLine(line: string): string {
  return line
    .replace(/[\u00a0\u202f\t]+/g, ' ')
    .trim()
    .replace(BULLET, '')
    .replace(/(\d)\s*([½⅓⅔¼¾])/g, '$1 $2')
    .replace(/[½⅓⅔¼¾]/g, (sign) => FRACTIONS[sign])
    .replace(/\s*\([^)]*\)/g, '')
    // « Farine : 200 g » se lit comme « Farine 200 g ».
    .replace(/\s*:\s*(?=\S)/, ' ')
    // « 1 oignon, émincé » : la préparation ne s'achète pas.
    .replace(/,\s+.*$/, '')
    .replace(VAGUE, '')
    .replace(SINGLE, '1 ')
    .replace(/[.;,]+$/, '')
    .trim()
}

/** Les produits d'un texte collé, un par ligne. Une seule ligne peut les séparer par des virgules. */
export function parseIngredients(text: string, usedShops: string[] = []): QuickAdd[] {
  let lines = text.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length === 1) lines = lines[0].split(/[,;]\s+/)
  const items: QuickAdd[] = []
  let amount = ''
  for (const line of lines.slice(0, MAX_LINES)) {
    if (HEADING.test(line.trim())) continue
    const clean = cleanLine(line)
    if (!/\p{L}/u.test(clean) || MEASURED.test(clean)) {
      // Certains sites mettent la quantité seule sur sa ligne, juste avant le produit.
      amount = /\d/.test(clean) ? clean : ''
      continue
    }
    const item = parseQuickAdd(`${amount} ${clean}`.trim().slice(0, 120), usedShops)
    amount = ''
    if (!item.name) continue
    const same = items.find((other) => sameName(other.name, item.name))
    if (same) same.qty = addQuantities(same.qty, item.qty)
    else items.push(item)
  }
  return items
}

/** « 200 g » et « 300 g » font « 500 g ». Ce qui ne s'additionne pas s'écrit « 2 + 300 g ». */
export function addQuantities(a: string, b: string): string {
  if (!a || !b) return a || b
  const read = (qty: string) => /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(qty.trim())
  const [x, y] = [read(a), read(b)]
  if (!x || !y || x[2] !== y[2]) return `${a} + ${b}`
  const total = Number(x[1].replace(',', '.')) + Number(y[1].replace(',', '.'))
  const text = String(Math.round(total * 100) / 100)
  return `${/\.\d/.test(a + b) ? text : text.replace('.', ',')} ${x[2]}`.trim()
}

/** Ce qui change pour mettre ces produits dans la liste. Ceux qu'on a déjà y vont, sans être créés deux fois. */
export function addIngredients(products: Product[], items: QuickAdd[], create: (item: QuickAdd) => Product): Product[] {
  return items.map((item) => {
    const known = products.find((p) => sameName(p.name, item.name))
    if (!known) return create(item)
    const usual = known.usualQty ?? known.qty
    const qty = known.inList && !known.checked ? addQuantities(known.qty, item.qty) : item.qty || usual
    return {
      ...known,
      qty,
      usualQty: qty === usual ? null : usual,
      shop: item.shop || known.shop,
      inList: true,
      checked: false,
    }
  })
}
