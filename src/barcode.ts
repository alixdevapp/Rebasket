import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import type { BarcodeFormat } from 'barcode-detector/ponyfill'
import { language } from './i18n'
import { guessSection, newProduct, type Product } from './model'

export const PRODUCT_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const

export interface DetectedCode {
  rawValue: string
  format: string
}

interface Detector {
  detect(source: HTMLVideoElement): Promise<DetectedCode[]>
}

/** Le lecteur du téléphone quand il existe (Android), sinon ZXing (iPhone). */
export async function createDetector(formats: readonly string[]): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: any }).BarcodeDetector
  if (Native) {
    const supported: string[] = await Native.getSupportedFormats().catch(() => [])
    if (supported.includes('ean_13')) return new Native({ formats: formats.filter((f) => supported.includes(f)) })
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  prepareZXingModule({ overrides: { locateFile: () => wasmUrl } })
  return new BarcodeDetector({ formats: [...formats] as BarcodeFormat[] })
}

/** Vérifie le chiffre de contrôle, pour refuser une lecture floue ou une faute de frappe. */
export function isValidBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false
  const digits = [...code].map(Number)
  const check = digits.pop()!
  const sum = digits.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

/** Un même article peut se lire en UPC à 12 chiffres ou en EAN à 13 : on garde une seule forme. */
export const canonicalBarcode = (code: string) => (code.length === 12 ? `0${code}` : code)

/** Cherche le produit dans la base libre Open Food Facts. `null` : produit inconnu. */
export async function lookupBarcode(barcode: string): Promise<Product | null> {
  const fields = `product_name,product_name_${language},brands,quantity,image_front_small_url,categories_tags`
  const response = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?product_type=all&fields=${fields}`,
    { signal: AbortSignal.timeout(10_000) },
  )
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Open Food Facts : ${response.status}`)
  const { product } = await response.json()
  const name = (product?.[`product_name_${language}`] || product?.product_name || '').trim()
  if (!name) return null
  const image = String(product.image_front_small_url ?? '')
  return newProduct({
    name,
    barcode,
    brand: String(product.brands ?? '').split(',')[0].trim(),
    image: image.startsWith('https://') ? image : '',
    sectionId: guessSection(name, product.categories_tags ?? []),
  })
}
