import { useRef, useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { CardsSheet } from './CardsSheet'
import { StoreMode } from './StoreMode'
import { sectionLabel, tr } from './i18n'
import { withUsualQty, groupBySection, groupByShop, newWeekChanges, oftenBought, urgentFirst, type ListState, type Product } from './model'
import { estimate, euros } from './prices'
import type { Meal } from './meals'
import { reservation, type Member, type Team } from './people'
import { readItem, writeItem } from './storage'
import { Icon, Picture, Quantity, Sheet, Stars, Tag } from './ui'

interface ViewProps {
  state: ListState
  onSave: (products: Product[]) => void
  onOpen: (product: Product) => void
}

function Details({ product: p, hideShop, team }: { product: Product; hideShop?: boolean; team?: Team | null }) {
  const taker = team && reservation(team, p.reservedBy)
  return (
    <span class="details">
      <span class="name"><Picture product={p} />{p.name}</span>
      <Tag value={p.tag} />
      {taker && <span class={taker.mine ? 'tag mine' : 'tag'}>{taker.mine ? tr.iTakeIt : tr.takesIt(`${taker.avatar} ${taker.name}`)}</span>}
      {p.shop && !hideShop && <small class="shop">{p.shop}</small>}
      {p.brand && <small>{p.brand}</small>}
      {p.price > 0 && <small>{euros(p.price)}</small>}
      <Stars value={p.rating} />
    </span>
  )
}

function AddedBy({ member }: { member?: Member }) {
  if (!member) return null
  return <span class="added-by" role="img" aria-label={tr.addedBy(member.name)}>{member.avatar}</span>
}

type Grouping = 'rayon' | 'magasin'
const GROUPING_KEY = 'courses.grouping'
const groupings = (): { id: Grouping; label: string }[] => [
  { id: 'rayon', label: tr.bySection },
  { id: 'magasin', label: tr.byShop },
]

/** Un appui suffit pour ajouter un produit acheté régulièrement. */
function OftenBought(props: { title: string; products: Product[]; label: (p: Product) => string; onPick: (p: Product) => void }) {
  if (!props.products.length) return null
  return (
    <section class="often">
      <h2>{props.title}</h2>
      <div>
        {props.products.map((p) => (
          <button key={p.id} aria-label={props.label(p)} onClick={() => props.onPick(p)}>
            <span aria-hidden="true">{emojiFor(p)}</span> {p.name}
          </button>
        ))}
      </div>
    </section>
  )
}

export function ListView({ state, authors, team, onPaste, shared, onAdd, onSave, onOpen, onNewWeek, onClear, onRemoveAll }: ViewProps & {
  authors: Member[]
  team: Team | null
  onPaste: () => void
  shared: boolean
  onAdd: (product: Product) => void
  onNewWeek: () => void
  onClear: () => void
  onRemoveAll: () => void
}) {
  const [shopping, setShopping] = useState(false)
  const [showingCards, setShowingCards] = useState(false)
  const [emptying, setEmptying] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Un choix par téléphone : chacun peut trier la liste commune à sa façon.
  const [grouping, setGrouping] = useState<Grouping>(() =>
    readItem(GROUPING_KEY) === 'magasin' ? 'magasin' : 'rayon',
  )
  const byShop = grouping === 'magasin'
  const chooseGrouping = (next: Grouping) => {
    writeItem(GROUPING_KEY, next)
    setGrouping(next)
  }
  const list = state.products.filter((p) => p.inList)
  const avatars = new Map(authors.map((m) => [m.id, m]))
  const left = list.filter((p) => !p.checked).length
  const cost = estimate(list)
  const oneOffsDone = list.filter((p) => p.checked && !p.inBase).length

  return (
    <>
      <header class="title">
        <h1>{list.length === 0 ? tr.listEmpty : left === 0 ? tr.listDone : tr.left(left)}</h1>
        {list.length > 0 && <progress max={list.length} value={list.length - left} aria-label={tr.progress} />}
        {cost && <p>{tr.estimated(euros(cost.total))}{cost.unknown > 0 && ` ${tr.withoutPrice(cost.unknown)}`}</p>}
      </header>

      <div class="at-shop">
        {left > 0 && <button class="primary" onClick={() => setShopping(true)}>{tr.storeMode}</button>}
        <button class="quiet" aria-label={tr.cards} onClick={() => setShowingCards(true)}><Icon name="card" />{left === 0 && tr.cards}</button>
      </div>
      {shopping && <StoreMode state={state} team={team} byShop={byShop} onSave={onSave} onCards={() => setShowingCards(true)} onClose={() => setShopping(false)} />}
      {showingCards && <CardsSheet onClose={() => setShowingCards(false)} />}

      {list.length > 0 && (
        <div class="filters" role="group" aria-label={tr.sortList}>
          {groupings().map((g) => (
            <button key={g.id} aria-pressed={grouping === g.id} onClick={() => chooseGrouping(g.id)}>{g.label}</button>
          ))}
        </div>
      )}
      {byShop && list.length > 0 && !list.some((p) => p.shop) && (
        <p class="hint">{tr.noShopYet}</p>
      )}

      {(byShop ? groupByShop : groupBySection)(list, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{sectionLabel(section)}</h2>
          <ul>
            {urgentFirst(products).sort((a, b) => Number(a.checked) - Number(b.checked)).map((p) => (
              <li key={p.id} class={p.checked ? 'row done' : 'row'}>
                <label class="check">
                  <input
                    type="checkbox"
                    checked={p.checked}
                    aria-label={tr.inCart(p.name)}
                    onChange={(e) => onSave([{ ...p, checked: e.currentTarget.checked }])}
                  />
                  <span class="box"><Icon name="check" /></span>
                  <Details product={p} hideShop={byShop} team={p.checked ? null : team} />
                  <Quantity value={p.qty} />
                  <AddedBy member={avatars.get(p.addedBy)} />
                </label>
                <button class="more" aria-label={tr.editProduct(p.name)} onClick={() => onOpen(p)}><Icon name="more" /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <OftenBought
        title={tr.oftenBought}
        products={oftenBought(state.products).filter((p) => !p.inList)}
        label={(p) => tr.addToList(p.name)}
        onPick={onAdd}
      />

      <button class="quiet" onClick={onPaste}>{tr.pasteTitle}</button>
      <button class={left === 0 ? 'primary' : 'quiet'} onClick={() => setConfirming(true)}>{tr.newWeek}</button>
      <button class="quiet danger-text" onClick={() => setEmptying(true)}>{tr.emptyOrRemove}</button>

      {emptying && (
        <EmptySheet
          inList={list.length}
          total={state.products.length}
          shared={shared}
          onClear={onClear}
          onRemoveAll={onRemoveAll}
          onClose={() => setEmptying(false)}
        />
      )}

      {confirming && (
        <Sheet title={tr.newWeekTitle} onClose={() => setConfirming(false)}>
          <p>
            {tr.newWeekBase} {oneOffsDone > 0 && `${tr.newWeekOneOffs(oneOffsDone)} `}{tr.newWeekMissed}
          </p>
          <button
            class="primary"
            onClick={() => {
              onSave(newWeekChanges(state.products))
              setConfirming(false)
              onNewWeek()
            }}
          >
            {tr.newWeekConfirm}
          </button>
        </Sheet>
      )}
    </>
  )
}

function EmptySheet(props: {
  inList: number
  total: number
  shared: boolean
  onClear: () => void
  onRemoveAll: () => void
  onClose: () => void
}) {
  const [removing, setRemoving] = useState(false)
  return (
    <Sheet title={tr.emptyOrRemove} onClose={props.onClose}>
      {props.inList > 0 && (
        <>
          <p>{tr.clearExplained}</p>
          <button class="primary" onClick={() => { props.onClear(); props.onClose() }}>{tr.clearList}</button>
        </>
      )}
      <p>
        {tr.removeAllExplained(props.total)}{props.shared && <b>{tr.removeAllShared}</b>}. {tr.otherListsKept}
      </p>
      {removing ? (
        <button class="danger" onClick={() => { props.onRemoveAll(); props.onClose() }}>{tr.removeAllConfirm(props.total)}</button>
      ) : (
        <button class="quiet danger-text" onClick={() => setRemoving(true)}>{tr.removeAll}</button>
      )}
    </Sheet>
  )
}

export function BaseView({ state, meals, onSave, onOpen, onMeal, onNewMeal }: ViewProps & { meals: Meal[]; onMeal: (name: string) => void; onNewMeal: () => void }) {
  const base = state.products.filter((p) => p.inBase)
  return (
    <>
      <header class="title">
        <h1>{tr.baseCount(base.length)}</h1>
        <p>{tr.baseExplained}</p>
      </header>
      <section class="often">
        <h2>{tr.meals}</h2>
        <div>
          {meals.map((meal) => (
            <button key={meal.name} onClick={() => onMeal(meal.name)}><span aria-hidden="true">🍽️</span> {meal.name}</button>
          ))}
          <button onClick={onNewMeal}>{tr.newMeal}</button>
        </div>
        {!meals.length && <p class="hint">{tr.mealsHint}</p>}
      </section>
      <OftenBought
        title={tr.oftenForBase}
        products={oftenBought(state.products)}
        label={(p) => tr.addToBase(p.name)}
        onPick={(p) => onSave([{ ...p, inBase: true, inList: true, checked: p.inList && p.checked }])}
      />
      {groupBySection(base, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{sectionLabel(section)}</h2>
          <ul>
            {products.map((p) => (
              <li key={p.id} class="row">
                <button class="open" onClick={() => onOpen(p)}>
                  <Details product={p} />
                  <Quantity value={p.qty} />
                </button>
                <InListSwitch product={p} label={tr.thisWeek(p.name)} onSave={onSave} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

const FILTERS: { label: () => string; keep: (p: Product) => boolean }[] = [
  { label: () => tr.filterAll, keep: () => true },
  { label: () => tr.filterLiked, keep: (p) => p.rating >= 4 },
  { label: () => tr.filterAvoid, keep: (p) => p.rating > 0 && p.rating <= 2 },
  { label: () => tr.filterUnrated, keep: (p) => p.rating === 0 },
]

/** Met un produit dans la liste en cours, ou l'en retire. */
function InListSwitch({ product: p, label, onSave }: { product: Product; label: string; onSave: ViewProps['onSave'] }) {
  return (
    <label class="switch">
      <input
        type="checkbox"
        role="switch"
        checked={p.inList}
        aria-label={label}
        onChange={(e) => onSave([{ ...withUsualQty(p), inList: e.currentTarget.checked, checked: false }])}
      />
      <span />
    </label>
  )
}

const HOLD = 500

/** Lever le doigt après un appui long compte comme un appui : il ne doit rien toucher. */
function ignoreRelease() {
  const ignore = (e: Event) => { e.preventDefault(); e.stopPropagation() }
  addEventListener('click', ignore, { capture: true, once: true })
  addEventListener('pointerdown', () => removeEventListener('click', ignore, true), { capture: true, once: true })
}

/** Un appui long. Bouger le doigt fait défiler la page : ce n'en est plus un. */
function useHold() {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const start = useRef({ x: 0, y: 0 })
  const stop = () => clearTimeout(timer.current)
  return (run: () => void) => ({
    onPointerDown: (e: PointerEvent) => {
      stop()
      start.current = { x: e.clientX, y: e.clientY }
      if (e.button === 0) timer.current = setTimeout(() => { navigator.vibrate?.(20); ignoreRelease(); run() }, HOLD)
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    // Android signale aussi l'appui long par son menu, parfois avant la fin du délai.
    onContextMenu: (e: Event) => { e.preventDefault(); stop(); ignoreRelease(); run() },
  })
}

export function ProductsView({ state, shared, onSave, onOpen, onRemove }: ViewProps & { shared: boolean; onRemove: (products: Product[]) => void }) {
  const [filter, setFilter] = useState(0)
  // `null` : on ne choisit pas de produits à supprimer.
  const [selected, setSelected] = useState<string[] | null>(null)
  const shown = state.products.filter(FILTERS[filter].keep)
  // Seul ce qui est à l'écran peut être supprimé : un filtre ou l'autre téléphone a pu en cacher.
  const chosen = shown.filter((p) => selected?.includes(p.id))
  const toggle = (id: string) => setSelected((ids) => (ids?.includes(id) ? ids.filter((i) => i !== id) : [...(ids ?? []), id]))
  const onHold = useHold()
  const allChosen = chosen.length === shown.length

  return (
    <>
      <header class="title">
        <h1>{selected ? tr.chosen(chosen.length) : tr.allProducts}</h1>
        <p>{selected ? `${tr.selectExplained}${shared ? ` ${tr.selectShared}` : ''}` : tr.allProductsExplained}</p>
      </header>
      <div class="filters" role="group" aria-label={tr.filterProducts}>
        {FILTERS.map((f, i) => (
          <button key={i} aria-pressed={filter === i} onClick={() => setFilter(i)}>{f.label()}</button>
        ))}
      </div>
      {shown.length === 0 && <p class="empty">{tr.noProducts}</p>}
      {shown.length > 0 && (
        <button class="quiet" onClick={() => setSelected(selected && !allChosen ? shown.map((p) => p.id) : [])}>
          {!selected ? tr.select : allChosen ? tr.selectNone : tr.selectAll}
        </button>
      )}
      {groupBySection(shown, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{sectionLabel(section)}</h2>
          <ul>
            {products.map((p) => {
              const details = (
                <span class="details">
                  <Details product={p} />
                  {p.comment && <q>{p.comment}</q>}
                </span>
              )
              return selected ? (
                <li key={p.id} class="row">
                  <label class="check">
                    <input type="checkbox" checked={selected.includes(p.id)} aria-label={tr.selectProduct(p.name)} onChange={() => toggle(p.id)} />
                    <span class="box"><Icon name="check" /></span>
                    {details}
                  </label>
                </li>
              ) : (
                // Un appui long choisit déjà ce produit, comme dans les autres apps Android.
                <li key={p.id} class="row" {...onHold(() => setSelected([p.id]))}>
                  <button class="open" onClick={() => onOpen(p)}>{details}</button>
                  <InListSwitch product={p} label={tr.inList(p.name)} onSave={onSave} />
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {selected && (
        <div class="selection">
          <button class="icon" aria-label={tr.stopSelecting} onClick={() => setSelected(null)}><Icon name="close" /></button>
          <button class="danger" disabled={!chosen.length} onClick={() => { onRemove(chosen); setSelected(null) }}>{tr.deleteChosen(chosen.length)}</button>
        </div>
      )}
    </>
  )
}
