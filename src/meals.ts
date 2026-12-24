import { language } from './i18n'
import type { Product } from './model'
import { sameName, type QuickAdd } from './quickAdd'

export interface Ingredient {
  product: Product
  qty: string
}

export interface Meal {
  name: string
  ingredients: Ingredient[]
}

/**
 * Un repas n'existe qu'à travers ses produits : chacun note ceux dont il fait partie, avec la quantité.
 * Un produit renommé ou supprimé l'est donc aussi dans ses repas.
 */
export function mealsOf(products: Product[]): Meal[] {
  const meals = new Map<string, Ingredient[]>()
  for (const product of products) {
    for (const [name, qty] of Object.entries(product.meals)) meals.set(name, [...(meals.get(name) ?? []), { product, qty }])
  }
  return [...meals]
    .map(([name, ingredients]) => ({ name, ingredients: ingredients.sort((a, b) => a.product.name.localeCompare(b.product.name, language)) }))
    .sort((a, b) => a.name.localeCompare(b.name, language))
}

const without = (meals: Product['meals'], name: string) => Object.fromEntries(Object.entries(meals).filter(([key]) => key !== name))

/** Ce qui change pour donner à un repas ce nom et ces ingrédients. `previous` : son nom d'avant, s'il existait. */
export function saveMeal(
  products: Product[], previous: string | null, name: string, items: Pick<QuickAdd, 'name' | 'qty'>[], create: (item: Pick<QuickAdd, 'name' | 'qty'>) => Product,
): Product[] {
  // Un nouveau repas qui porte un nom déjà pris complète l'autre, au lieu de l'effacer.
  const key = mealsOf(products).find((meal) => meal.name !== previous && sameName(meal.name, name))?.name ?? name
  const changes = new Map<string, Product>()
  for (const p of products) if (previous !== null && Object.hasOwn(p.meals, previous)) changes.set(p.id, { ...p, meals: without(p.meals, previous) })
  for (const item of items) {
    const known = products.find((p) => sameName(p.name, item.name)) ?? create({ ...item, qty: '' })
    const product = changes.get(known.id) ?? known
    changes.set(known.id, { ...product, meals: { ...product.meals, [key]: item.qty } })
  }
  return [...changes.values()]
}
