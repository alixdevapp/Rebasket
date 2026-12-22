import { useState } from 'preact/hooks'
import { normalize, search, type Product } from './model'
import { Icon, Stars } from './ui'

export function AddBar(props: {
  products: Product[]
  onAdd: (name: string) => void
  onPick: (product: Product) => void
  onScan: () => void
}) {
  const [text, setText] = useState('')
  const name = text.trim()
  const matches = name ? search(props.products, name).slice(0, 5) : []
  const exact = matches.find((p) => normalize(p.name) === normalize(name))

  const submit = (e: Event) => {
    e.preventDefault()
    if (!name) return
    if (exact) props.onPick(exact)
    else props.onAdd(name)
    setText('')
  }

  return (
    <form class="add" onSubmit={submit}>
      <div class="add-row">
        <input
          aria-label="Ajouter un produit"
          placeholder="Ajouter un produit"
          value={text}
          maxLength={120}
          enterkeyhint="done"
          autocomplete="off"
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <button type="button" class="scan" onClick={props.onScan}><Icon name="scan" />Scanner</button>
      </div>
      {name && (
        <ul class="suggestions">
          {matches.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { props.onPick(p); setText('') }}>
                <span>{p.name}{p.brand && <small> {p.brand}</small>}</span>
                {p.inList ? <small>dans la liste</small> : <Stars value={p.rating} />}
              </button>
            </li>
          ))}
          {!exact && <li><button type="submit"><span>Ajouter « {name} »</span></button></li>}
        </ul>
      )}
    </form>
  )
}
