import { useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { tr } from './i18n'
import { parseIngredients } from './ingredients'
import { guessSection, type Product } from './model'
import { quantityLabel, sameName, type QuickAdd } from './quickAdd'
import { Icon, Sheet } from './ui'

/** Colle une recette ou une liste : chaque ligne devient un produit, à garder ou non. */
export function PasteSheet(props: { text: string; products: Product[]; onAdd: (items: QuickAdd[]) => void; onClose: () => void }) {
  const [text, setText] = useState(props.text)
  const [skipped, setSkipped] = useState<string[]>([])
  const items = parseIngredients(text, props.products.map((p) => p.shop))
  const kept = items.filter((item) => !skipped.includes(item.name))
  const toggle = (name: string) => setSkipped(skipped.includes(name) ? skipped.filter((n) => n !== name) : [...skipped, name])

  return (
    <Sheet title={tr.pasteTitle} onClose={props.onClose}>
      <form onSubmit={(e) => { e.preventDefault(); props.onAdd(kept) }}>
        <label>
          {tr.pasteText}
          <textarea rows={items.length ? 3 : 7} placeholder={tr.pasteExample} value={text} onInput={(e) => setText(e.currentTarget.value)} />
        </label>
        {items.length > 0 && (
          <>
            <p class="hint">{tr.pasteHint}</p>
            <ul class="pasted">
              {items.map((item) => {
                const known = props.products.find((p) => sameName(p.name, item.name))
                const on = !skipped.includes(item.name)
                return (
                  <li key={item.name} class={on ? 'row' : 'row off'}>
                    <label class="check">
                      <input type="checkbox" checked={on} aria-label={item.name} onChange={() => toggle(item.name)} />
                      <span class="box"><Icon name="check" /></span>
                      <span class="details">
                        <span class="name">{emojiFor({ name: item.name, sectionId: known?.sectionId ?? guessSection(item.name) })} {item.name}</span>
                        {known?.inList && !known.checked && <small>{tr.alreadyInList}</small>}
                      </span>
                      {item.qty && <b class="qty">{quantityLabel(item.qty)}</b>}
                    </label>
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <div class="actions">
          <button class="primary" disabled={!kept.length}>{tr.pasteAdd(kept.length)}</button>
        </div>
      </form>
    </Sheet>
  )
}
