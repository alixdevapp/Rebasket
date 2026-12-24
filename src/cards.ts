import writerUrl from 'zxing-wasm/writer/zxing_writer.wasm?url'
import { isValidBarcode } from './barcode'
import { randomId } from './model'
import { readItem, writeItem } from './storage'

/** Une carte de fidélité. Elle reste sur ce téléphone : elle n'est jamais envoyée avec une liste partagée. */
export interface Card {
  id: string
  name: string
  code: string
  format: CardFormat
}

/** Les codes lus par l'appareil photo, et leur nom pour les redessiner. */
const WRITERS = {
  ean_13: 'EAN13',
  ean_8: 'EAN8',
  upc_a: 'UPCA',
  upc_e: 'UPCE',
  code_128: 'Code128',
  code_39: 'Code39',
  code_93: 'Code93',
  codabar: 'Codabar',
  itf: 'ITF',
  qr_code: 'QRCode',
  aztec: 'Aztec',
  data_matrix: 'DataMatrix',
  pdf417: 'PDF417',
} as const
export type CardFormat = keyof typeof WRITERS
export const CARD_FORMATS = Object.keys(WRITERS) as CardFormat[]

const KEY = 'courses.cards'
const isFormat = (value: unknown): value is CardFormat => CARD_FORMATS.includes(value as CardFormat)
export const isSquare = (format: CardFormat) => ['qr_code', 'aztec', 'data_matrix'].includes(format)

/** Pour un numéro tapé, ou un format que le téléphone ne nomme pas. */
export function guessFormat(code: string): CardFormat {
  if (!isValidBarcode(code)) return 'code_128'
  return code.length === 13 ? 'ean_13' : code.length === 12 ? 'upc_a' : 'ean_8'
}

export function newCard(name: string, code: string, format?: string): Card {
  return { id: randomId(), name: name.trim().slice(0, 40), code, format: isFormat(format) ? format : guessFormat(code) }
}

/** Ne garde que les cartes complètes : elles peuvent venir d'un fichier modifié. */
export function parseCards(raw: unknown): Card[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((c) => typeof c?.name === 'string' && c.name.trim() && typeof c.code === 'string' && c.code && c.code.length <= 2000)
    .slice(0, 100)
    .map((c) => newCard(c.name, c.code, c.format))
}

export function readCards(): Card[] {
  try {
    return parseCards(JSON.parse(readItem(KEY) ?? '[]'))
  } catch {
    return []
  }
}

export const writeCards = (cards: Card[]) => writeItem(KEY, JSON.stringify(cards))

/** Ajoute les cartes d'une sauvegarde, sans doubler celles qui sont déjà là. */
export const mergeCards = (cards: Card[], added: Card[]) => [
  ...cards,
  ...added.filter((a) => !cards.some((c) => c.code === a.code && c.format === a.format)),
]

/** Le code de la carte en image, ou `null` si ce numéro ne peut pas s'écrire dans ce format. */
export async function drawCode({ code, format }: Card): Promise<string | null> {
  const { prepareZXingModule, writeBarcode } = await import('zxing-wasm/writer')
  prepareZXingModule({ overrides: { locateFile: () => writerUrl } })
  const { svg, error } = await writeBarcode(code, { format: WRITERS[format], scale: 4 })
  return error || !svg ? null : `data:image/svg+xml,${encodeURIComponent(svg)}`
}
