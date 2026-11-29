import { PAPERS } from '../posters/print'

/**
 * What Printmade sells: every poster as a printed art print, bare or framed,
 * produced and shipped by Print API (printapi.nl).
 *
 * Prices are what the customer pays, in euros including VAT. They must equal the
 * sale prices set per product in the Print API portal under "Betaalscherm"
 * (manage/productoffers), because Print API's payment page charges those.
 *
 * TODO(backend): replace the placeholder `productId`s with the real ones from the
 * Print API portal's product list (Producten → product offers).
 */

export type ProductKind = 'poster' | 'framed'
export type FrameColor = 'black' | 'white' | 'oak'

/** Paper sizes (keys of PAPERS) that can be ordered as a print. The other sizes stay download-only. */
export const PRINT_SIZES = ['a4', 'a3', 'a2', '50x70', 'sq30', 'sq50'] as const
export type PrintSize = (typeof PRINT_SIZES)[number]

export const isPrintSize = (paper: string): paper is PrintSize => (PRINT_SIZES as readonly string[]).includes(paper)

/** Price in euros incl. VAT per product and size. */
const PRICES: Record<ProductKind, Record<PrintSize, number>> = {
  poster: { a4: 19.95, a3: 24.95, a2: 34.95, '50x70': 39.95, sq30: 24.95, sq50: 36.95 },
  framed: { a4: 49.95, a3: 64.95, a2: 89.95, '50x70': 109.95, sq30: 64.95, sq50: 99.95 },
}

export const PRODUCTS: Record<ProductKind, { name: { en: string; nl: string }; detail: { en: string; nl: string } }> = {
  poster: {
    name: { en: 'Art print', nl: 'Kunstprint' },
    detail: { en: 'Heavy matte paper, 200 g/m², rolled in a sturdy tube', nl: 'Stevig mat papier, 200 g/m², opgerold in een stevige koker' },
  },
  framed: {
    name: { en: 'Framed print', nl: 'Ingelijste print' },
    detail: { en: 'The art print in a wooden frame with acrylic glass, ready to hang', nl: 'De kunstprint in een houten lijst met acrylglas, klaar om op te hangen' },
  },
}

export const FRAMES: Record<FrameColor, { en: string; nl: string }> = {
  black: { en: 'Black', nl: 'Zwart' },
  white: { en: 'White', nl: 'Wit' },
  oak: { en: 'Oak', nl: 'Eiken' },
}

export function unitPrice(kind: ProductKind, size: PrintSize): number {
  return PRICES[kind][size]
}

/** Print API product id for a print. Placeholder ids until the real ones are filled in (see TODO above). */
export function printApiProductId(kind: ProductKind, size: PrintSize, frame?: FrameColor): string {
  return kind === 'framed' ? `framed_${size}_${frame ?? 'black'}` : `poster_${size}`
}

export const sizeLabel = (size: string) => PAPERS[size]?.label ?? size

export function formatPrice(eur: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(eur)
}

/** Countries we ship to (ISO 3166-1 alpha-2, as Print API expects). */
export const COUNTRIES = ['NL', 'BE', 'DE', 'LU', 'FR', 'AT', 'DK', 'ES', 'IT', 'PT', 'IE', 'SE', 'FI', 'PL', 'CZ', 'GB', 'CH', 'NO', 'US', 'CA', 'AU'] as const

export function countryName(code: string, locale: string) {
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code } catch { return code }
}

/** US addresses need a state (ISO 3166-2:US) for Print API. */
export const needsState = (country: string) => country === 'US'

/** "Art print" or "Framed print · Oak" */
export const productLine = (lang: 'en' | 'nl', product: ProductKind, frame?: FrameColor) =>
  product === 'framed' ? `${PRODUCTS.framed.name[lang]} · ${FRAMES[frame ?? 'black'][lang]}` : PRODUCTS.poster.name[lang]
