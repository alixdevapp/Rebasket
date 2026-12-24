import { useEffect, useRef, useState } from 'preact/hooks'
import { sectionLabel, tr } from './i18n'
import { groupBySection, groupByShop, urgentFirst, type ListState, type Product } from './model'
import { keepScreenOn } from './native'
import { reservation, type Team } from './people'
import { PriceField } from './PriceField'
import { estimate, euros } from './prices'
import { Icon, Picture, Quantity, Tag } from './ui'

/** Après une coche, la ligne suivante remonte sous le doigt : un double appui ne doit pas la cocher aussi. */
const DOUBLE_TAP = 400

/** Plein écran pour le magasin : gros caractères, écran allumé, et ce qui est pris descend en bas. */
export function StoreMode(props: { state: ListState; team: Team | null; byShop: boolean; onSave: (products: Product[]) => void; onCards: () => void; onClose: () => void }) {
  const { state, team } = props
  const ref = useRef<HTMLDialogElement>(null)
  const lastTap = useRef(0)
  const [last, setLast] = useState<{ id: string; checked: boolean } | null>(null)

  useEffect(() => {
    ref.current?.showModal()
    return keepScreenOn()
  }, [])

  const list = state.products.filter((p) => p.inList)
  const left = list.filter((p) => !p.checked)
  // Ce dont l'autre s'occupe descend plus bas : il reste ici ce que je dois prendre.
  const others = team ? left.filter((p) => p.reservedBy && p.reservedBy !== team.me) : []
  const mine = left.filter((p) => !others.includes(p))
  const taken = list.filter((p) => p.checked)
  const cost = estimate(list)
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
  const reserve = (products: Product[], id: string) => props.onSave(products.map((p) => ({ ...p, reservedBy: id })))
  const claim = (p: Product) => {
    const taker = team && !p.checked && reservation(team, p.reservedBy)
    if (!team || p.checked) return null
    return (
      <button
        class={taker ? 'claim on' : 'claim'}
        aria-pressed={!!taker && taker.mine}
        aria-label={tr.claim(p.name)}
        onClick={() => reserve([p], taker && taker.mine ? '' : team.me)}
      >
        {taker ? <span class="avatar">{taker.avatar}</span> : <Icon name="hand" />}
      </button>
    )
  }
  const row = (p: Product) => (
    <li key={p.id}>
      <button class="take" aria-pressed={p.checked} onClick={() => tap(p)}>
        <Picture product={p} />
        <span class="details">
          <span class="name">{p.name}</span>
          <Tag value={p.tag} />
          {p.brand && <small>{p.brand}</small>}
        </span>
        <Quantity value={p.qty} />
      </button>
      {claim(p)}
    </li>
  )

  return (
    <dialog ref={ref} class="store-mode" aria-label={tr.storeMode} onClose={props.onClose}>
      <header>
        <h2>{left.length ? tr.left(left.length) : tr.cartFull}</h2>
        <button class="chip cards" aria-label={tr.cards} onClick={props.onCards}><Icon name="card" /></button>
        <button class="chip" onClick={() => ref.current?.close()}>{tr.quit}</button>
        <progress max={list.length} value={taken.length} aria-label={tr.progress} />
        {cost && <p>{tr.inTrolley(euros(cost.taken), euros(cost.total))}</p>}
      </header>
      {(props.byShop ? groupByShop : groupBySection)(mine, state.sections).map(({ section, products }) => (
        <section key={section.id}>
          <h3>
            {sectionLabel(section)}
            {team && products.some((p) => !p.reservedBy) && (
              <button class="chip" aria-label={tr.claim(sectionLabel(section))} onClick={() => reserve(products.filter((p) => !p.reservedBy), team.me)}>{tr.iTakeIt}</button>
            )}
          </h3>
          <ul>{urgentFirst(products).map(row)}</ul>
        </section>
      ))}
      {team && [...new Set(others.map((p) => p.reservedBy))].map((id) => {
        const taker = reservation(team, id)!
        return (
          <section key={id} class="others">
            <h3>{tr.takesIt(`${taker.avatar} ${taker.name}`)}</h3>
            <ul>{others.filter((p) => p.reservedBy === id).map(row)}</ul>
          </section>
        )
      })}
      {taken.length > 0 && (
        <section class="taken">
          <h3>{tr.taken}</h3>
          <ul>{taken.map(row)}</ul>
        </section>
      )}
      {changed && (
        <div class="undo" role="status">
          <span>{(changed.checked ? tr.justTaken : tr.putBack)(changed.name)}</span>
          {changed.checked && (
            <PriceField key={changed.id} value={changed.price} label={tr.priceOf(changed.name)} placeholder={tr.price} onChange={(price) => props.onSave([{ ...changed, price }])} />
          )}
          <button onClick={() => { check(changed, !changed.checked); setLast(null) }}>{tr.undo}</button>
        </div>
      )}
    </dialog>
  )
}
