import { useState } from 'preact/hooks'
import { parsePrice, priceText } from './prices'

/** Un prix en euros. Ce qui n'en est pas un est effacé en quittant le champ. */
export function PriceField(props: { value: number; label?: string; placeholder?: string; onChange: (price: number) => void }) {
  // Le texte tapé reste tel quel pendant la frappe : « 1, » n'est pas encore « 1,20 ».
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <input
      inputMode="decimal"
      autocomplete="off"
      maxLength={8}
      aria-label={props.label}
      placeholder={props.placeholder}
      value={typed ?? priceText(props.value)}
      onInput={(e) => {
        const text = e.currentTarget.value
        setTyped(text)
        const price = parsePrice(text)
        if (price !== null) props.onChange(price)
      }}
      onBlur={() => setTyped(null)}
    />
  )
}
