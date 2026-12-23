import { useState } from 'preact/hooks'
import type { Product, Section } from './model'
import type { Member } from './people'
import { shopNames } from './quickAdd'
import { Sheet } from './ui'

export function ProductSheet(props: {
  product: Product
  isNew: boolean
  sections: Section[]
  shops: string[]
  author?: Member
  onClose: () => void
  onSave: (product: Product) => void
  onDelete: () => void
}) {
  const { product, isNew } = props
  // Seuls les champs touchés ici sont gardés : le reste suit ce que l'autre téléphone enregistre.
  const [edits, setEdits] = useState<Partial<Product>>({})
  const [deleting, setDeleting] = useState(false)
  const draft = { ...product, ...edits }
  const set = (change: Partial<Product>) => setEdits((e) => ({ ...e, ...change }))
  const name = draft.name.trim()

  const save = (change: Partial<Product> = {}) => {
    if (!name) return
    props.onSave({ ...draft, name, comment: draft.comment.trim(), qty: draft.qty.trim(), brand: draft.brand.trim(), shop: draft.shop.trim(), ...change })
    props.onClose()
  }

  return (
    <Sheet title={isNew ? 'Nouveau produit' : product.name} onClose={props.onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(isNew ? { inList: true } : {}) }}>
        {props.author && <p class="hint">{props.author.avatar} Ajouté à la liste par {props.author.name}</p>}
        {draft.image && <img class="photo" src={draft.image} alt="" />}
        {isNew && draft.barcode && !product.name && (
          <p>Ce code-barres ({draft.barcode}) est inconnu. Donne un nom au produit et l’app le reconnaîtra la prochaine fois.</p>
        )}
        <fieldset class="rating">
          <legend>Vous avez aimé&nbsp;?</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              class={n <= draft.rating ? 'on' : ''}
              aria-label={`${n} sur 5`}
              aria-pressed={draft.rating === n}
              onClick={() => set({ rating: draft.rating === n ? 0 : n })}
            >
              ★
            </button>
          ))}
        </fieldset>
        <label>
          Commentaire
          <textarea rows={2} maxLength={500} placeholder="Trop sucré, prendre l’autre marque…" value={draft.comment} onInput={(e) => set({ comment: e.currentTarget.value })} />
        </label>
        <label>
          Nom
          <input required maxLength={120} value={draft.name} onInput={(e) => set({ name: e.currentTarget.value })} />
        </label>
        <div class="pair">
          <label>
            Marque
            <input maxLength={80} value={draft.brand} onInput={(e) => set({ brand: e.currentTarget.value })} />
          </label>
          <label>
            Quantité
            <input maxLength={30} placeholder="2, 500 g…" value={draft.qty} onInput={(e) => set({ qty: e.currentTarget.value })} />
          </label>
        </div>
        <label>
          Magasin
          <input maxLength={40} list="magasins" placeholder="Peu importe" value={draft.shop} onInput={(e) => set({ shop: e.currentTarget.value })} />
          <datalist id="magasins">{shopNames(props.shops).map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label>
          Rayon
          <select value={draft.sectionId} onChange={(e) => set({ sectionId: e.currentTarget.value })}>
            {!props.sections.some((s) => s.id === draft.sectionId) && <option value={draft.sectionId}>Sans rayon</option>}
            {props.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label class="inline">
          <input type="checkbox" checked={draft.inBase} onChange={(e) => set({ inBase: e.currentTarget.checked })} />
          On l’achète chaque semaine
        </label>

        <button class="primary" type="submit">{isNew ? 'Ajouter à la liste' : 'Enregistrer'}</button>
        {!isNew && (
          <button type="button" class="quiet" onClick={() => save({ inList: !product.inList, checked: false })}>
            {product.inList ? 'Retirer de la liste' : 'Ajouter à la liste'}
          </button>
        )}
        {!isNew && (deleting ? (
          <button type="button" class="danger" onClick={props.onDelete}>Supprimer aussi sa note, pour vous deux</button>
        ) : (
          <button type="button" class="quiet danger-text" onClick={() => setDeleting(true)}>Supprimer le produit</button>
        ))}
      </form>
    </Sheet>
  )
}
