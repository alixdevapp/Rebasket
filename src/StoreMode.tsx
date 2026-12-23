import { useEffect, useRef, useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { groupBySection, groupByShop, urgentFirst, type ListState, type Product } from './model'
import { keepScreenOn } from './native'
import { Tag } from './ui'

/** Après une coche, la ligne suivante remonte sous le doigt : un double appui ne doit pas la cocher aussi. */
const DOUBLE_TAP = 400

/** Plein écran pour le magasin : gros caractères, écran allumé, et ce qui est pris descend en bas. */
export function StoreMode(props: { state: ListState; byShop: boolean; onSave: (products: Product[]) => void; onClose: () => void }) {
  const { state } = props
  const ref = useRef<HTMLDialogElement>(null)
  const lastTap = useRef(0)
  const [last, setLast] = useState<{ id: string; checked: boolean } | null>(null)

  useEffect(() => {
    ref.current?.showModal()
    return keepScreenOn()
  }, [])

  const list = state.products.filter((p) => p.inList)
  const left = list.filter((p) => !p.checked)
  const taken = list.filter((p) => p.checked)
  const changed = last && list.find((p) => p.id === last.id && p.checked === last.checked)

  const check = (p: Product, checked: boolean) => {
    props.onSave([{ ...p, checked }])
    setLast({ id: p.id, checked })
  }
  const tap = (p: Product) => {
    if (Date.now() - lastTap.current < DOUBLE_TAP) return
    lastTap.current = Date.now()
    check(p, !p.checked)
  }
  const row = (p: Product) => (
    <li key={p.id}>
      <button aria-pressed={p.checked} onClick={() => tap(p)}>
        <span class="emoji" aria-hidden="true">{emojiFor(p)}</span>
        <span class="details">
          <span class="name">{p.name}</span>
          <Tag value={p.tag} />
          {p.brand && <small>{p.brand}</small>}
        </span>
        {p.qty && <b>{p.qty}</b>}
      </button>
    </li>
  )

  return (
    <dialog ref={ref} class="store-mode" aria-label="Mode magasin" onClose={props.onClose}>
      <header>
        <h2>{left.length ? `${left.length} à prendre` : 'Panier plein !'}</h2>
        <button class="chip" onClick={() => ref.current?.close()}>Quitter</button>
        <progress max={list.length} value={taken.length} aria-label="Avancement des courses" />
      </header>
      {(props.byShop ? groupByShop : groupBySection)(left, state.sections).map(({ section, products }) => (
        <section key={section.id}>
          <h3>{section.name}</h3>
          <ul>{urgentFirst(products).map(row)}</ul>
        </section>
      ))}
      {taken.length > 0 && (
        <section class="taken">
          <h3>Déjà pris</h3>
          <ul>{taken.map(row)}</ul>
        </section>
      )}
      {changed && (
        <div class="undo" role="status">
          <span>{changed.name} : {changed.checked ? 'pris' : 'remis à prendre'}</span>
          <button onClick={() => { check(changed, !changed.checked); setLast(null) }}>Annuler</button>
        </div>
      )}
    </dialog>
  )
}
