import { useEffect, useRef, useState } from 'preact/hooks'
import { tr } from './i18n'
import { normalize } from './model'
import { matchingShops, shopNames } from './quickAdd'
import { Icon } from './ui'

/** Un menu déroulant de magasins où l'on peut aussi taper, pour filtrer ou pour en ajouter un. */
export function ShopPicker(props: { value: string; used: string[]; onChange: (shop: string) => void }) {
  const { value } = props
  const [open, setOpen] = useState(false)
  // Le magasin déjà choisi ne filtre rien : on veut voir les autres pour en changer.
  const [typing, setTyping] = useState(false)
  const [active, setActive] = useState(-1)
  const picker = useRef<HTMLDivElement>(null)
  // En haut de la fiche, le menu reste visible au-dessus du clavier.
  useEffect(() => {
    if (open) picker.current?.scrollIntoView({ block: 'start' })
  }, [open])

  const all = shopNames(props.used)
  const known = all.find((shop) => normalize(shop) === normalize(value))
  const shops = typing ? matchingShops(all, value) : all
  const options = [
    ...(value && !typing ? [{ shop: '', label: tr.anyShop }] : []),
    ...shops.map((shop) => ({ shop, label: shop })),
    ...(value.trim() && !known ? [{ shop: value.trim(), label: tr.useShop(value.trim()) }] : []),
  ]

  const show = (next: boolean) => {
    setOpen(next)
    setTyping(false)
    setActive(-1)
  }
  const choose = (shop: string) => {
    props.onChange(shop)
    show(false)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      const next = Math.max(0, Math.min(options.length - 1, active + step))
      setActive(next)
      document.getElementById(`magasin-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (open && (e.key === 'Enter' || e.key === 'Escape')) {
      // Ferme le menu, pas la fiche du produit.
      e.preventDefault()
      if (e.key === 'Enter' && options[active]) choose(options[active].shop)
      else show(false)
    }
  }

  return (
    <div class="picker" ref={picker}>
      <label for="magasin">{tr.shop}</label>
      <div class="picker-field">
        <input
          id="magasin"
          role="combobox"
          aria-expanded={open}
          aria-controls="magasins"
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `magasin-${active}` : undefined}
          autocomplete="off"
          maxLength={40}
          placeholder={tr.chooseShop}
          value={value}
          onClick={() => !open && show(true)}
          onInput={(e) => {
            props.onChange(e.currentTarget.value)
            setOpen(true)
            setTyping(true)
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // « lidl » tapé à la main devient « Lidl ».
            if (known && known !== value) props.onChange(known)
            show(false)
          }}
        />
        {/* Garder le focus où il est évite que le menu se ferme avant le clic. */}
        <button type="button" class="icon" aria-label={tr.showShops} aria-expanded={open} onMouseDown={(e) => e.preventDefault()} onClick={() => show(!open)}>
          <Icon name={open ? 'up' : 'down'} />
        </button>
      </div>
      {open && options.length > 0 && (
        <ul id="magasins" role="listbox" aria-label={tr.shops} onMouseDown={(e) => e.preventDefault()}>
          {options.map((option, i) => (
            <li
              key={option.label}
              id={`magasin-${i}`}
              role="option"
              aria-selected={!!option.shop && option.shop === known}
              class={i === active ? 'active' : undefined}
              onClick={() => choose(option.shop)}
            >
              {option.label}
              {!!option.shop && option.shop === known && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
