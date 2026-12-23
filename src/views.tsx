import { useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { StoreMode } from './StoreMode'
import { groupBySection, groupByShop, newWeekChanges, oftenBought, urgentFirst, type ListState, type Product } from './model'
import type { Member } from './people'
import { readItem, writeItem } from './storage'
import { Icon, Picture, Quantity, Sheet, Stars, Tag } from './ui'

interface ViewProps {
  state: ListState
  onSave: (products: Product[]) => void
  onOpen: (product: Product) => void
}

function Details({ product: p, hideShop }: { product: Product; hideShop?: boolean }) {
  return (
    <span class="details">
      <span class="name"><Picture product={p} />{p.name}</span>
      <Tag value={p.tag} />
      {p.shop && !hideShop && <small class="shop">{p.shop}</small>}
      {p.brand && <small>{p.brand}</small>}
      <Stars value={p.rating} />
    </span>
  )
}

function AddedBy({ member }: { member?: Member }) {
  if (!member) return null
  return <span class="added-by" role="img" aria-label={`Ajouté par ${member.name}`}>{member.avatar}</span>
}

type Grouping = 'rayon' | 'magasin'
const GROUPING_KEY = 'courses.grouping'
const GROUPINGS: { id: Grouping; label: string }[] = [
  { id: 'rayon', label: 'Par rayon' },
  { id: 'magasin', label: 'Par magasin' },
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

export function ListView({ state, authors, shared, onAdd, onSave, onOpen, onNewWeek, onClear, onRemoveAll }: ViewProps & {
  authors: Member[]
  shared: boolean
  onAdd: (product: Product) => void
  onNewWeek: () => void
  onClear: () => void
  onRemoveAll: () => void
}) {
  const [shopping, setShopping] = useState(false)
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
  const oneOffsDone = list.filter((p) => p.checked && !p.inBase).length

  return (
    <>
      <header class="title">
        <h1>{list.length === 0 ? 'La liste est vide' : left === 0 ? 'Panier plein, bravo à vous deux.' : `${left} à prendre`}</h1>
        {list.length > 0 && <progress max={list.length} value={list.length - left} aria-label="Avancement des courses" />}
      </header>

      {left > 0 && <button class="primary" onClick={() => setShopping(true)}>Mode magasin</button>}
      {shopping && <StoreMode state={state} byShop={byShop} onSave={onSave} onClose={() => setShopping(false)} />}

      {list.length > 0 && (
        <div class="filters" role="group" aria-label="Trier la liste">
          {GROUPINGS.map((g) => (
            <button key={g.id} aria-pressed={grouping === g.id} onClick={() => chooseGrouping(g.id)}>{g.label}</button>
          ))}
        </div>
      )}
      {byShop && list.length > 0 && !list.some((p) => p.shop) && (
        <p class="hint">Aucun magasin pour l’instant. Écris par exemple « lait @Lidl », ou touche les trois points d’un produit.</p>
      )}

      {(byShop ? groupByShop : groupBySection)(list, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{section.name}</h2>
          <ul>
            {urgentFirst(products).sort((a, b) => Number(a.checked) - Number(b.checked)).map((p) => (
              <li key={p.id} class={p.checked ? 'row done' : 'row'}>
                <label class="check">
                  <input
                    type="checkbox"
                    checked={p.checked}
                    aria-label={`${p.name} dans le caddie`}
                    onChange={(e) => onSave([{ ...p, checked: e.currentTarget.checked }])}
                  />
                  <span class="box"><Icon name="check" /></span>
                  <Details product={p} hideShop={byShop} />
                  <Quantity value={p.qty} />
                  <AddedBy member={avatars.get(p.addedBy)} />
                </label>
                <button class="more" aria-label={`Modifier ${p.name}`} onClick={() => onOpen(p)}><Icon name="more" /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <OftenBought
        title="Souvent achetés"
        products={oftenBought(state.products).filter((p) => !p.inList)}
        label={(p) => `Ajouter ${p.name} à la liste`}
        onPick={onAdd}
      />

      <button class={left === 0 ? 'primary' : 'quiet'} onClick={() => setConfirming(true)}>Nouvelle semaine</button>
      <button class="quiet danger-text" onClick={() => setEmptying(true)}>Vider ou tout supprimer</button>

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
        <Sheet title="Commencer une nouvelle semaine" onClose={() => setConfirming(false)}>
          <p>
            Toute la base revient dans la liste, rien n’est coché.
            {oneOffsDone > 0 && ` ${oneOffsDone > 1 ? `Les ${oneOffsDone} achats ponctuels déjà pris sortent` : 'L’achat ponctuel déjà pris sort'} de la liste.`}
            {' '}Ce que vous n’avez pas trouvé y reste.
          </p>
          <button
            class="primary"
            onClick={() => {
              onSave(newWeekChanges(state.products))
              setConfirming(false)
              onNewWeek()
            }}
          >
            Remettre la base dans la liste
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
  const all = props.total > 1 ? `les ${props.total} produits` : 'le produit'
  return (
    <Sheet title="Vider ou tout supprimer" onClose={props.onClose}>
      {props.inList > 0 && (
        <>
          <p>Vider la liste de courses garde vos produits, vos notes et la base.</p>
          <button class="primary" onClick={() => { props.onClear(); props.onClose() }}>Vider la liste de courses</button>
        </>
      )}
      <p>
        Tout supprimer efface {all} de cette liste, avec la base et les notes
        {props.shared && <b>, pour toutes les personnes qui la partagent</b>}. Vos autres listes ne changent pas.
      </p>
      {removing ? (
        <button class="danger" onClick={() => { props.onRemoveAll(); props.onClose() }}>Oui, supprimer {all}</button>
      ) : (
        <button class="quiet danger-text" onClick={() => setRemoving(true)}>Supprimer tous les produits</button>
      )}
    </Sheet>
  )
}

export function BaseView({ state, onSave, onOpen }: ViewProps) {
  const base = state.products.filter((p) => p.inBase)
  return (
    <>
      <header class="title">
        <h1>{base.length} produit{base.length > 1 ? 's' : ''} chaque semaine</h1>
        <p>Décoche ce que vous ne voulez pas cette fois. La base ne change pas.</p>
      </header>
      <OftenBought
        title="Souvent achetés, à mettre dans la base ?"
        products={oftenBought(state.products)}
        label={(p) => `Mettre ${p.name} dans la base`}
        onPick={(p) => onSave([{ ...p, inBase: true, inList: true, checked: p.inList && p.checked }])}
      />
      {groupBySection(base, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{section.name}</h2>
          <ul>
            {products.map((p) => (
              <li key={p.id} class="row">
                <button class="open" onClick={() => onOpen(p)}>
                  <Details product={p} />
                  <Quantity value={p.qty} />
                </button>
                <InListSwitch product={p} label={`${p.name} cette semaine`} onSave={onSave} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

const FILTERS: { label: string; keep: (p: Product) => boolean }[] = [
  { label: 'Tous', keep: () => true },
  { label: 'On a aimé', keep: (p) => p.rating >= 4 },
  { label: 'À éviter', keep: (p) => p.rating > 0 && p.rating <= 2 },
  { label: 'Pas encore notés', keep: (p) => p.rating === 0 },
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
        onChange={(e) => onSave([{ ...p, inList: e.currentTarget.checked, checked: false }])}
      />
      <span />
    </label>
  )
}

export function ProductsView({ state, onSave, onOpen }: ViewProps) {
  const [filter, setFilter] = useState(0)
  const shown = state.products.filter(FILTERS[filter].keep)
  return (
    <>
      <header class="title">
        <h1>Tous nos produits</h1>
        <p>Active un produit pour le mettre dans la liste.</p>
      </header>
      <div class="filters" role="group" aria-label="Filtrer les produits">
        {FILTERS.map((f, i) => (
          <button key={f.label} aria-pressed={filter === i} onClick={() => setFilter(i)}>{f.label}</button>
        ))}
      </div>
      {shown.length === 0 && <p class="empty">Aucun produit ici pour l’instant. Ouvre un produit pour lui donner une note.</p>}
      {groupBySection(shown, state.sections).map(({ section, products }) => (
        <section key={section.id} class="group">
          <h2>{section.name}</h2>
          <ul>
            {products.map((p) => (
              <li key={p.id} class="row">
                <button class="open" onClick={() => onOpen(p)}>
                  <span class="details">
                    <Details product={p} />
                    {p.comment && <q>{p.comment}</q>}
                  </span>
                </button>
                <InListSwitch product={p} label={`${p.name} dans la liste`} onSave={onSave} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
