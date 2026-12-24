import { language } from './i18n'
import type { Product } from './model'
import { countOf } from './quickAdd'

const MAX_PRICE = 9999

/** « 1,20 », « 1.2 € » ou rien. `null` : ce n'est pas un prix. */
export function parsePrice(text: string): number | null {
  const clean = text.replace(/[\s€]/g, '').replace(',', '.')
  if (!clean) return 0
  if (!/^(\d+\.?\d*|\.\d+)$/.test(clean)) return null
  return Math.min(MAX_PRICE, Math.round(Number(clean) * 100) / 100)
}

/** Pour le champ de saisie : « 1,20 », sans symbole. */
export const priceText = (price: number) => (price ? price.toLocaleString(language, { minimumFractionDigits: 2, useGrouping: false }) : '')

export const euros = (amount: number) => amount.toLocaleString(language, { style: 'currency', currency: 'EUR' })

/** Cinq paquets coûtent cinq fois le prix. Avec une unité, comme « 500 g », le prix est celui de la ligne. */
export const lineTotal = (p: Pick<Product, 'price' | 'qty'>) => p.price * (countOf(p.qty) ?? 1)

export interface Estimate {
  total: number
  /** Ce qui est déjà dans le caddie. */
  taken: number
  /** Combien de produits n'ont pas de prix. */
  unknown: number
}

/** `null` tant qu'aucun produit de la liste n'a de prix. */
export function estimate(list: Product[]): Estimate | null {
  const sum = (products: Product[]) => Math.round(products.reduce((total, p) => total + lineTotal(p), 0) * 100) / 100
  const total = sum(list)
  return total ? { total, taken: sum(list.filter((p) => p.checked)), unknown: list.filter((p) => !p.price).length } : null
}
