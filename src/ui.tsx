import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { emojiFor } from './emoji'
import { tr } from './i18n'
import { quantityLabel } from './quickAdd'
import type { Product, ProductTag } from './model'

const PATHS: Record<string, string> = {
  list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  repeat: 'M4 11V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3M20 13v2a3 3 0 0 1-3 3H5m3 3-3-3 3-3',
  star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Zm-6 9c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M16 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.800c2.100.7 3.500 2.600 3.500 5.200',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M11 8v8M13.500 8v8M16 8v8',
  close: 'M6 6l12 12M18 6 6 18',
  camera: 'M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Z',
  check: 'm5 12.500 4.500 4.500L19 7.500',
  more: 'M12 5.500v.01M12 12v.01M12 18.500v.01',
  hand: 'M7 11.500V6.500a1.500 1.500 0 0 1 3 0V11m0-1V4.500a1.500 1.500 0 0 1 3 0V11m0-5a1.500 1.500 0 0 1 3 0v6m0-3a1.500 1.500 0 0 1 3 0v5.500a6.500 6.500 0 0 1-6.500 6.500c-3 0-4.700-1.500-6-4L4.300 14a1.500 1.500 0 0 1 2.700-1.500l1 1.500',
  card: 'M4 5.500h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1ZM7 9v6M10 9v6M13.500 9v6M17 9v6',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
}

export function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Le panier de la marque. L'anse suit la couleur du texte, pour rester visible en mode sombre. */
export function Logo() {
  return (
    <svg viewBox="0 8 160 146" width="38" height="35" aria-hidden="true">
      <path d="M36 80V62a43 43 0 0184-14" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" />
      <path d="M138 34l-8 40-34-22z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round" />
      <path fill="#ff5630" d="M16 78h128a7 7 0 017 8l-12 55a13 13 0 01-13 10H34a13 13 0 01-13-10L9 86a7 7 0 017-8z" />
      <path d="M44.5 99.500v29M67.500 99.500v29M92.500 99.500v29M115.500 99.500v29" stroke="var(--ground)" stroke-width="11" stroke-linecap="round" />
    </svg>
  )
}

/** Panneau du bas. `<dialog>` gère le focus et le bouton retour d'Android. */
export function Sheet(props: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog
      ref={ref}
      class="sheet"
      aria-label={props.title}
      onClose={props.onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      <div class="sheet-body">
        <header>
          <h2>{props.title}</h2>
          <button class="icon" aria-label={tr.close} onClick={() => ref.current?.close()}><Icon name="close" /></button>
        </header>
        {props.children}
      </div>
    </dialog>
  )
}

/** La photo du produit, sinon son icône. Une photo en ligne peut manquer au fond du magasin. */
export function Picture({ product }: { product: Product }) {
  const [broken, setBroken] = useState('')
  return product.image && broken !== product.image ? (
    <img class="picture" src={product.image} alt="" loading="lazy" onError={() => setBroken(product.image)} />
  ) : (
    <span class="emoji" aria-hidden="true">{emojiFor(product)}</span>
  )
}

export function Quantity({ value }: { value: string }) {
  const label = quantityLabel(value)
  return label ? <b class="qty">{label}</b> : null
}

export const TAGS = ['urgent', 'promo'] as const

export function Tag({ value }: { value: ProductTag }) {
  return value ? <span class={`tag ${value}`}>{tr[value]}</span> : null
}

export function Stars({ value }: { value: number }) {
  if (!value) return null
  return <span class="stars" role="img" aria-label={tr.rating(value)}>{'★'.repeat(value)}<i>{'★'.repeat(5 - value)}</i></span>
}
