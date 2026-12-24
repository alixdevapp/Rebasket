import { useState } from 'preact/hooks'
import { sectionLabel, tr } from './i18n'
import type { Product, Section } from './model'
import { quantityLabel } from './quickAdd'
import { shrinkPhoto } from './photo'
import type { Member } from './people'
import { PriceField } from './PriceField'
import { euros, lineTotal } from './prices'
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
    props.onSave({ ...draft, name, comment: draft.comment.trim(), qty: draft.qty.trim(), brand: draft.brand.trim(), shop: draft.shop.trim(), ...(draft.qty === product.qty ? {} : { usualQty: null }), ...change })
    props.onClose()
  }

  return (
    <Sheet title={isNew ? tr.newProduct : product.name} onClose={props.onClose}>
      <form class="product" onSubmit={(e) => { e.preventDefault(); save(isNew ? { inList: true } : {}) }}>
        {isNew && draft.barcode && !product.name && (
          <p class="hint">{tr.unknownBarcode(draft.barcode)}</p>
        )}
        <div class="product-top">
          <button type="button" class="photo-button" aria-expanded={editingPhoto} aria-label={draft.image ? tr.editPhoto : tr.addPhoto} onClick={() => setEditingPhoto(!editingPhoto)}>
            {draft.image ? <img src={draft.image} alt="" /> : <Icon name="camera" />}
          </button>
          <div>
            <fieldset class="rating">
              <legend>{tr.liked}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  class={n <= draft.rating ? 'on' : ''}
                  aria-label={tr.rating(n)}
                  aria-pressed={draft.rating === n}
                  onClick={() => set({ rating: draft.rating === n ? 0 : n })}
                >
                  ★
                </button>
              ))}
            </fieldset>
            {props.author && <p class="hint author">{props.author.avatar} {tr.addedBy(props.author.name)}</p>}
          </div>
        </div>
        {editingPhoto && (
          <div class="photo-actions">
            {draft.image && <img class="photo" src={draft.image} alt="" />}
            <label class="chip file">
              {draft.image ? tr.retakePhoto : tr.takePhoto}
              <input type="file" accept="image/*" capture="environment" onChange={(e) => addPhoto(e.currentTarget)} />
            </label>
            <label class="chip file">
              {tr.choosePhoto}
              <input type="file" accept="image/*" onChange={(e) => addPhoto(e.currentTarget)} />
            </label>
            {draft.image && <button type="button" class="chip" onClick={() => { set({ image: '' }); setEditingPhoto(false) }}>{tr.remove}</button>}
          </div>
        )}
        {photoFailed && <p class="error" role="alert">{tr.photoFailed}</p>}
        <label>
          {tr.name}
          <input required maxLength={120} value={draft.name} onInput={(e) => set({ name: e.currentTarget.value })} />
        </label>
        <div class="trio">
          <label>
            {tr.quantity}
            <input maxLength={30} placeholder={tr.quantityExample} value={draft.qty} onInput={(e) => set({ qty: e.currentTarget.value })} />
          </label>
          <label>
            {tr.price}
            <PriceField value={draft.price} placeholder="€" onChange={(price) => set({ price })} />
          </label>
          <ShopPicker value={draft.shop} used={props.shops} onChange={(shop) => set({ shop })} />
        </div>
        {lineTotal(draft) !== draft.price && <p class="hint">{quantityLabel(draft.qty)} = {euros(lineTotal(draft))}</p>}
        <div class="pair">
          <label>
            {tr.brand}
            <input maxLength={80} value={draft.brand} onInput={(e) => set({ brand: e.currentTarget.value })} />
          </label>
          <label>
            {tr.section}
            <select value={draft.sectionId} onChange={(e) => set({ sectionId: e.currentTarget.value })}>
              {!props.sections.some((s) => s.id === draft.sectionId) && <option value={draft.sectionId}>{tr.noSection}</option>}
              {props.sections.map((s) => <option key={s.id} value={s.id}>{sectionLabel(s)}</option>)}
            </select>
          </label>
        </div>
        <label>
          {tr.comment}
          <textarea rows={1} maxLength={500} placeholder={tr.commentExample} value={draft.comment} onInput={(e) => set({ comment: e.currentTarget.value })} />
        </label>
        <div class="tags" role="group" aria-label={tr.tags}>
          <button type="button" aria-pressed={draft.inBase} onClick={() => set({ inBase: !draft.inBase })}>{tr.everyWeek}</button>
          {TAGS.map((tag) => (
            <button type="button" key={tag} aria-pressed={draft.tag === tag} onClick={() => set({ tag: draft.tag === tag ? '' : tag })}>{tr[tag]}</button>
          ))}
        </div>
        {/* Toujours visible, même quand le clavier réduit la fiche. */}
        <div class="actions">
          {deleting ? (
            <>
              <button type="button" class="quiet" onClick={() => setDeleting(false)}>{tr.keep}</button>
              <button type="button" class="danger" onClick={props.onDelete}>{props.shared ? tr.removeForAll : tr.removeConfirm}</button>
            </>
          ) : (
            <>
              {!isNew && <button type="button" class="quiet danger-text" aria-label={tr.removeProduct} onClick={() => setDeleting(true)}>{tr.delete}</button>}
              <button class="primary" type="submit">{isNew ? tr.addToTheList : tr.save}</button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  )
}
