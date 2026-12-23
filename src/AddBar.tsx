import { useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { guessSection, normalize, search, type Product } from './model'
import { parseQuickAdd, sameName, shopBeingTyped, shopNames, type QuickAdd } from './quickAdd'
import { Stars } from './ui'

const usedShops = (products: Product[]) => products.map((p) => p.shop)

export function AddBar(props: {
  products: Product[]
  onAdd: (item: QuickAdd) => void
  onPick: (product: Product, item: QuickAdd) => void
}) {
  const [text, setText] = useState('')
  const typed = text.trim()
  // Un nom qu'on a déjà, comme « 7 céréales », n'est pas à découper.
  const whole = props.products.find((p) => normalize(p.name) === normalize(typed))
  const item = whole ? { name: whole.name, qty: '', shop: '' } : parseQuickAdd(typed, usedShops(props.products))
  const matches = item.name ? search(props.products, item.name).slice(0, 5) : []
  const exact = item.name ? props.products.find((p) => sameName(p.name, item.name)) : undefined
  if (exact && !matches.includes(exact)) matches.unshift(exact)

  const shopStart = shopBeingTyped(text)
  const shops =
    shopStart === null
      ? []
      : shopNames(usedShops(props.products))
          .filter((s) => normalize(s).startsWith(normalize(shopStart)) && normalize(s) !== normalize(shopStart))
          .slice(0, 4)

  const pick = (product: Product) => {
    props.onPick(product, item)
    setText('')
  }
  const submit = (e: Event) => {
    e.preventDefault()
    if (!item.name) return
    if (exact) return pick(exact)
    props.onAdd(item)
    setText('')
  }
  const extras = [item.qty, item.shop].filter(Boolean).join(' · ')

  return (
    <form class="add" onSubmit={submit}>
      <input
        aria-label="Ajouter un produit"
        placeholder="Ajouter, ex. : 2 L lait @Lidl"
        value={text}
        maxLength={120}
        enterkeyhint="done"
        autocomplete="off"
        onInput={(e) => setText(e.currentTarget.value)}
      />
      {typed && (item.name || shops.length > 0) && (
        <div class="suggestions">
          {shops.length > 0 && (
            <div class="shops" role="group" aria-label="Magasins">
              {shops.map((shop) => (
                <button type="button" key={shop} onClick={() => setText(text.replace(/@[^@]*$/, `@${shop} `))}>{shop}</button>
              ))}
            </div>
          )}
          <ul>
            {matches.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => pick(p)}>
                  <span>{emojiFor(p)} {p.name}{p.brand && <small> {p.brand}</small>}</span>
                  {extras ? <small>{extras}</small> : p.inList ? <small>dans la liste</small> : <Stars value={p.rating} />}
                </button>
              </li>
            ))}
            {item.name && !exact && (
              <li>
                <button type="submit">
                  <span>Ajouter {emojiFor({ name: item.name, sectionId: guessSection(item.name) })} {item.name}</span>
                  {extras && <small>{extras}</small>}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </form>
  )
}
