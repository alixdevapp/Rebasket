import { useState } from 'preact/hooks'
import type { Product, Section } from './model'
import { shrinkPhoto } from './photo'
import type { Member } from './people'
import { ShopPicker } from './ShopPicker'
import { Icon, Sheet, TAGS } from './ui'

export function ProductSheet(props: {
  product: Product
  isNew: boolean
  shared: boolean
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
  const [editingPhoto, setEditingPhoto] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const draft = { ...product, ...edits }
  const set = (change: Partial<Product>) => setEdits((e) => ({ ...e, ...change }))
  const name = draft.name.trim()

  const addPhoto = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setPhotoFailed(false)
    try {
      set({ image: await shrinkPhoto(file) })
      setEditingPhoto(false)
    } catch {
      setPhotoFailed(true)
    }
  }

  const save = (change: Partial<Product> = {}) => {
    if (!name) return
    props.onSave({ ...draft, name, comment: draft.comment.trim(), qty: draft.qty.trim(), brand: draft.brand.trim(), shop: draft.shop.trim(), ...change })
    props.onClose()
  }

  return (
    <Sheet title={isNew ? 'Nouveau produit' : product.name} onClose={props.onClose}>
      <form class="product" onSubmit={(e) => { e.preventDefault(); save(isNew ? { inList: true } : {}) }}>
        {isNew && draft.barcode && !product.name && (
          <p class="hint">Code-barres inconnu ({draft.barcode}). Donne un nom au produit, l’app le reconnaîtra ensuite.</p>
        )}
        <div class="product-top">
          <button type="button" class="photo-button" aria-expanded={editingPhoto} aria-label={draft.image ? 'Modifier la photo' : 'Ajouter une photo'} onClick={() => setEditingPhoto(!editingPhoto)}>
            {draft.image ? <img src={draft.image} alt="" /> : <Icon name="camera" />}
          </button>
          <div>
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
            {props.author && <p class="hint author">{props.author.avatar} Ajouté par {props.author.name}</p>}
          </div>
        </div>
        {editingPhoto && (
          <div class="photo-actions">
            {draft.image && <img class="photo" src={draft.image} alt="" />}
            <label class="chip file">
              {draft.image ? 'Reprendre la photo' : 'Prendre une photo'}
              <input type="file" accept="image/*" capture="environment" onChange={(e) => addPhoto(e.currentTarget)} />
            </label>
            <label class="chip file">
              Choisir une photo
              <input type="file" accept="image/*" onChange={(e) => addPhoto(e.currentTarget)} />
            </label>
            {draft.image && <button type="button" class="chip" onClick={() => { set({ image: '' }); setEditingPhoto(false) }}>Retirer</button>}
          </div>
        )}
        {photoFailed && <p class="error" role="alert">Cette photo ne s’ouvre pas. Essaie avec une autre.</p>}
        <label>
          Nom
          <input required maxLength={120} value={draft.name} onInput={(e) => set({ name: e.currentTarget.value })} />
        </label>
        <div class="pair">
          <label>
            Quantité
            <input maxLength={30} placeholder="2, 500 g…" value={draft.qty} onInput={(e) => set({ qty: e.currentTarget.value })} />
          </label>
          <ShopPicker value={draft.shop} used={props.shops} onChange={(shop) => set({ shop })} />
        </div>
        <div class="pair">
          <label>
            Marque
            <input maxLength={80} value={draft.brand} onInput={(e) => set({ brand: e.currentTarget.value })} />
          </label>
          <label>
            Rayon
            <select value={draft.sectionId} onChange={(e) => set({ sectionId: e.currentTarget.value })}>
              {!props.sections.some((s) => s.id === draft.sectionId) && <option value={draft.sectionId}>Sans rayon</option>}
              {props.sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
        <label>
          Commentaire
          <textarea rows={1} maxLength={500} placeholder="Trop sucré, prendre l’autre marque…" value={draft.comment} onInput={(e) => set({ comment: e.currentTarget.value })} />
        </label>
        <div class="tags" role="group" aria-label="Étiquettes">
          <button type="button" aria-pressed={draft.inBase} onClick={() => set({ inBase: !draft.inBase })}>Chaque semaine</button>
          {TAGS.map((t) => (
            <button type="button" key={t.id} aria-pressed={draft.tag === t.id} onClick={() => set({ tag: draft.tag === t.id ? '' : t.id })}>{t.label}</button>
          ))}
        </div>
        {/* Toujours visible, même quand le clavier réduit la fiche. */}
        <div class="actions">
          {deleting ? (
            <>
              <button type="button" class="quiet" onClick={() => setDeleting(false)}>Garder</button>
              <button type="button" class="danger" onClick={props.onDelete}>{props.shared ? 'Supprimer pour tous' : 'Oui, supprimer'}</button>
            </>
          ) : (
            <>
              {!isNew && <button type="button" class="quiet danger-text" aria-label="Supprimer le produit" onClick={() => setDeleting(true)}>Supprimer</button>}
              <button class="primary" type="submit">{isNew ? 'Ajouter à la liste' : 'Enregistrer'}</button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  )
}
