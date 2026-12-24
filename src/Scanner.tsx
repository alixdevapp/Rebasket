import { useEffect, useRef, useState } from 'preact/hooks'
import { canonicalBarcode, isValidBarcode, lookupBarcode, PRODUCT_FORMATS } from './barcode'
import { Camera } from './Camera'
import { tr } from './i18n'
import { newProduct, type Product } from './model'
import { Picture, Sheet, Stars } from './ui'

/** Un produit connu se remet dans la liste d'un appui, paquet après paquet. Un nouveau ouvre sa fiche. */
export function Scanner(props: {
  products: Product[]
  onAdd: (product: Product) => void
  onOpen: (product: Product, isNew: boolean) => void
  onClose: () => void
}) {
  const [typed, setTyped] = useState('')
  const [searching, setSearching] = useState('')
  const [error, setError] = useState('')
  const [foundId, setFoundId] = useState('')
  const [added, setAdded] = useState('')
  // Le paquet qu'on vient de traiter est encore devant l'appareil photo.
  const [done, setDone] = useState('')
  const closed = useRef(false)
  useEffect(() => () => { closed.current = true }, [])

  const found = props.products.find((p) => p.id === foundId)

  const find = async (raw: string) => {
    const barcode = canonicalBarcode(raw)
    setAdded('')
    setTyped('')
    const known = props.products.find((p) => p.barcode === barcode)
    if (known) return setFoundId(known.id)
    setSearching(barcode)
    const blank = newProduct({ name: '', barcode, sectionId: 'divers' })
    const product = await lookupBarcode(barcode).catch(() => null)
    if (!closed.current) props.onOpen(product ?? blank, true)
  }
  const next = (product: Product) => {
    setDone(product.barcode)
    setFoundId('')
  }
  const submit = (e: Event) => {
    e.preventDefault()
    const code = typed.replace(/\D/g, '')
    if (!isValidBarcode(code)) return setError(tr.badBarcode)
    find(code)
  }

  if (found) {
    const toTake = found.inList && !found.checked
    return (
      <Sheet title={tr.scanTitle} onClose={props.onClose}>
        <div class="scanned" role="status">
          <Picture product={found} />
          <span class="details">
            <b>{found.name}</b>
            {found.brand && <small>{found.brand}</small>}
            <Stars value={found.rating} />
            {found.comment && <q>{found.comment}</q>}
          </span>
        </div>
        {toTake ? (
          <>
            <p>{tr.stillInList}</p>
            <button class="primary" onClick={() => next(found)}>{tr.scanNext}</button>
          </>
        ) : (
          <button class="primary" onClick={() => { props.onAdd(found); setAdded(tr.added(found.name)); next(found) }}>{tr.putInList}</button>
        )}
        <button class="quiet" onClick={() => props.onOpen(found, false)}>{tr.seeProduct}</button>
      </Sheet>
    )
  }

  return (
    <Sheet title={tr.scanTitle} onClose={props.onClose}>
      {searching ? (
        <p role="status">{tr.searchingProduct(searching)}</p>
      ) : (
        <>
          {added && <p class="scan-added" role="status">{added}. {tr.scanAnother}</p>}
          <Camera
            formats={PRODUCT_FORMATS}
            accept={({ rawValue }) => isValidBarcode(rawValue) && canonicalBarcode(rawValue) !== done}
            onCode={({ rawValue }) => find(rawValue)}
          />
          <form onSubmit={submit}>
            <label>
              {tr.barcodeNumber}
              <input inputMode="numeric" value={typed} placeholder="3017620422003" onInput={(e) => { setTyped(e.currentTarget.value); setError('') }} />
            </label>
            {error && <p class="error" role="alert">{error}</p>}
            <button class="quiet" type="submit" disabled={!typed}>{tr.findBarcode}</button>
          </form>
        </>
      )}
    </Sheet>
  )
}
