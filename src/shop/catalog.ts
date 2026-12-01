import { PAPERS } from '../posters/print'

/**
 * What Printmade sells: every poster as a printed art print, bare or framed,
 * produced and shipped by Print API (printapi.nl).
 *
 * Prices are what the customer pays, in euros including VAT. They must equal the
 * sale prices set per product in the Print API portal under "Betaalscherm"
 * (manage/productoffers), because Print API's payment page charges those.
 *
 * Print API product ids are in PRINTAPI_IDS below. List the ones on your account with
 * `PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs`.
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

/**
 * Print API product id per print. TODO(backend): every value is a placeholder until it is
 * replaced with the id from the Print API portal (Producten → product offers); the shop
 * refuses to place real orders while any placeholder is left (see SHOP_READY).
 */
const PRINTAPI_IDS: { poster: Record<PrintSize, string>; framed: Record<FrameColor, Record<PrintSize, string>> } = {
  poster: { a4: 'TODO_poster_a4', a3: 'TODO_poster_a3', a2: 'TODO_poster_a2', '50x70': 'TODO_poster_50x70', sq30: 'TODO_poster_sq30', sq50: 'TODO_poster_sq50' },
  framed: {
    black: { a4: 'TODO_framed_a4_black', a3: 'TODO_framed_a3_black', a2: 'TODO_framed_a2_black', '50x70': 'TODO_framed_50x70_black', sq30: 'TODO_framed_sq30_black', sq50: 'TODO_framed_sq50_black' },
    white: { a4: 'TODO_framed_a4_white', a3: 'TODO_framed_a3_white', a2: 'TODO_framed_a2_white', '50x70': 'TODO_framed_50x70_white', sq30: 'TODO_framed_sq30_white', sq50: 'TODO_framed_sq50_white' },
    oak: { a4: 'TODO_framed_a4_oak', a3: 'TODO_framed_a3_oak', a2: 'TODO_framed_a2_oak', '50x70': 'TODO_framed_50x70_oak', sq30: 'TODO_framed_sq30_oak', sq50: 'TODO_framed_sq50_oak' },
  },
}

/** Print API product id for a print. */
export function printApiProductId(kind: ProductKind, size: PrintSize, frame?: FrameColor): string {
  return kind === 'framed' ? PRINTAPI_IDS.framed[frame ?? 'black'][size] : PRINTAPI_IDS.poster[size]
}

/** False while any product id above is still a placeholder. */
export const PRODUCT_IDS_READY = ![...Object.values(PRINTAPI_IDS.poster), ...Object.values(PRINTAPI_IDS.framed).flatMap(Object.values)].some((id) => id.startsWith('TODO_'))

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
