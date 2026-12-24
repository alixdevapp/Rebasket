import { useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { tr } from './i18n'
import { parseIngredients } from './ingredients'
import type { Meal } from './meals'
import { quantityLabel, type QuickAdd } from './quickAdd'
import { Icon, Sheet } from './ui'

type Item = Pick<QuickAdd, 'name' | 'qty'>

/** Un repas enregistré : mettre ses ingrédients dans la liste, ou le modifier. */
export function MealSheet(props: {
  meal: Meal
  onAdd: (items: QuickAdd[]) => void
  onSave: (name: string, items: Item[]) => void
  onClose: () => void
}) {
  const { meal } = props
  const all = meal.ingredients.map(({ product, qty }) => ({ name: product.name, qty, product }))
  const [skipped, setSkipped] = useState<string[]>([])
  const [editing, setEditing] = useState<{ name: string; items: Item[]; more: string } | null>(null)
  const [deleting, setDeleting] = useState(false)

  if (editing) {
    const change = (part: Partial<typeof editing>) => setEditing({ ...editing, ...part })
    const items = [...editing.items, ...parseIngredients(editing.more)]
    return (
      <Sheet title={tr.editProduct(meal.name)} onClose={props.onClose}>
        <form onSubmit={(e) => { e.preventDefault(); props.onSave(editing.name.trim(), items) }}>
          <label>
            {tr.mealName}
            <input required maxLength={40} value={editing.name} onInput={(e) => change({ name: e.currentTarget.value })} />
          </label>
          <ul class="ingredients">
            {editing.items.map((item, i) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <input
                  aria-label={tr.quantityOf(item.name)}
                  maxLength={30}
                  placeholder={tr.quantity}
                  value={item.qty}
                  onInput={(e) => change({ items: editing.items.map((x, j) => (j === i ? { ...x, qty: e.currentTarget.value } : x)) })}
                />
                <button type="button" class="icon" aria-label={tr.removePerson(item.name)} onClick={() => change({ items: editing.items.filter((_, j) => j !== i) })}>
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
          <label>
            {tr.moreIngredients}
            <textarea rows={2} placeholder={tr.pasteExample} value={editing.more} onInput={(e) => change({ more: e.currentTarget.value })} />
          </label>
          <div class="actions">
            {deleting ? (
              <>
                <button type="button" class="quiet" onClick={() => setDeleting(false)}>{tr.keep}</button>
                <button type="button" class="danger" onClick={() => props.onSave(meal.name, [])}>{tr.removeConfirm}</button>
              </>
            ) : (
              <>
                <button type="button" class="quiet danger-text" onClick={() => setDeleting(true)}>{tr.deleteMeal}</button>
                <button class="primary" disabled={!editing.name.trim() || !items.length}>{tr.save}</button>
              </>
            )}
          </div>
          {deleting && <p class="hint">{tr.deleteMealHint}</p>}
        </form>
      </Sheet>
    )
  }

  const kept = all.filter((item) => !skipped.includes(item.product.id))
  return (
    <Sheet title={meal.name} onClose={props.onClose}>
      <p class="hint">{tr.pasteHint}</p>
      <ul class="pasted">
        {all.map(({ name, qty, product }) => {
          const on = !skipped.includes(product.id)
          return (
            <li key={product.id} class={on ? 'row' : 'row off'}>
              <label class="check">
                <input
                  type="checkbox"
                  checked={on}
                  aria-label={name}
                  onChange={() => setSkipped(on ? [...skipped, product.id] : skipped.filter((id) => id !== product.id))}
                />
                <span class="box"><Icon name="check" /></span>
                <span class="details">
                  <span class="name">{emojiFor(product)} {name}</span>
                  {product.inList && !product.checked && <small>{tr.alreadyInList}</small>}
                </span>
                {quantityLabel(qty) && <b class="qty">{quantityLabel(qty)}</b>}
              </label>
            </li>
          )
        })}
      </ul>
      <div class="actions">
        <button class="quiet" onClick={() => setEditing({ name: meal.name, items: all.map(({ name, qty }) => ({ name, qty })), more: '' })}>{tr.edit}</button>
        <button class="primary" disabled={!kept.length} onClick={() => props.onAdd(kept.map(({ name, qty }) => ({ name, qty, shop: '' })))}>{tr.pasteAdd(kept.length)}</button>
      </div>
    </Sheet>
  )
}
