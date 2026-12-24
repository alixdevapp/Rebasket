import { useEffect, useState } from 'preact/hooks'
import { isValidBarcode } from './barcode'
import { Camera } from './Camera'
import { CARD_FORMATS, drawCode, isSquare, newCard, readCards, writeCards, type Card } from './cards'
import { tr } from './i18n'
import { keepScreenOn } from './native'
import { Icon, Sheet } from './ui'

/** Les cartes de fidélité, à montrer à la caisse. Avec une seule carte, elle s'affiche tout de suite. */
export function CardsSheet({ onClose }: { onClose: () => void }) {
  const [cards, setCards] = useState(readCards)
  const [openId, setOpenId] = useState(cards.length === 1 ? cards[0].id : '')
  const [adding, setAdding] = useState(cards.length === 0)
  const card = cards.find((c) => c.id === openId)

  const update = (next: Card[]) => {
    writeCards(next)
    setCards(next)
  }

  return (
    <Sheet title={adding ? tr.newCard : card ? card.name : tr.cards} onClose={onClose}>
      {adding ? (
        <AddCard onAdd={(added) => { update([...cards, added]); setOpenId(added.id); setAdding(false) }} />
      ) : card ? (
        <ShowCard
          key={card.id}
          card={card}
          onDelete={() => {
            const rest = cards.filter((c) => c.id !== card.id)
            update(rest)
            setOpenId('')
            setAdding(rest.length === 0)
          }}
        />
      ) : (
        <ul class="lists">
          {cards.map((c) => (
            <li key={c.id}><button onClick={() => setOpenId(c.id)}><span>{c.name}</span><Icon name="card" /></button></li>
          ))}
        </ul>
      )}
      {!adding && card && cards.length > 1 && <button class="quiet" onClick={() => setOpenId('')}>{tr.allCards}</button>}
      {!adding && <button class="quiet" onClick={() => setAdding(true)}>{tr.addCard}</button>}
      {adding && cards.length > 0 && <button class="quiet" onClick={() => setAdding(false)}>{tr.back}</button>}
    </Sheet>
  )
}

function ShowCard({ card, onDelete }: { card: Card; onDelete: () => void }) {
  // `undefined` : le dessin est en cours.
  const [image, setImage] = useState<string | null>()
  const [confirming, setConfirming] = useState(false)
  useEffect(keepScreenOn, [])
  useEffect(() => {
    let closed = false
    drawCode(card).catch(() => null).then((next) => !closed && setImage(next))
    return () => { closed = true }
  }, [])

  return (
    <>
      <div class={isSquare(card.format) ? 'loyalty square' : 'loyalty'}>
        {image && <img src={image} alt={tr.codeOf(card.name)} />}
        <b>{card.code}</b>
      </div>
      {image === null && <p class="error">{tr.cardNotDrawn}</p>}
      <button class="quiet danger-text" onClick={() => (confirming ? onDelete() : setConfirming(true))}>
        {confirming ? tr.removeConfirm : tr.deleteCard}
      </button>
    </>
  )
}

function AddCard({ onAdd }: { onAdd: (card: Card) => void }) {
  const [scanned, setScanned] = useState<{ code: string; format: string } | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  return (
    <>
      {!scanned && (
        <Camera
          formats={CARD_FORMATS}
          accept={({ rawValue, format }) => !!rawValue && (!/^(ean|upc_a)/.test(format) || isValidBarcode(rawValue))}
          onCode={({ rawValue, format }) => { setScanned({ code: rawValue, format }); setCode(rawValue) }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          // Un numéro corrigé à la main n'a plus forcément le format lu.
          const typed = code.trim()
          if (name.trim() && typed) onAdd(newCard(name, typed, scanned?.code === typed ? scanned.format : undefined))
        }}
      >
        <label>
          {tr.cardNumber}
          <input value={code} maxLength={2000} autoComplete="off" onInput={(e) => setCode(e.currentTarget.value)} />
        </label>
        <label>
          {tr.cardShop}
          <input value={name} maxLength={40} autoComplete="off" onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <button class="primary" type="submit" disabled={!name.trim() || !code.trim()}>{tr.saveCard}</button>
        <p class="hint">{tr.cardsHint}</p>
      </form>
    </>
  )
}
