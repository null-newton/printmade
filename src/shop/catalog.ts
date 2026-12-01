import { PAPERS } from '../posters/print'

/**
 * What Printmade sells: every poster as a printed art print, produced and shipped by
 * Print API (printapi.nl). Print API has no square paper posters, so 30 × 30 and
 * 50 × 50 cm stay download-only, as do the inch sizes.
 *
 * Prices are what the customer pays, in euros including VAT. Print API's payment page
 * charges the sale prices set in its portal (manage/productoffers): the product's price
 * plus the price of each option in PRINT_SPECS. Those must add up to PRICES, or the
 * `shop` function cancels the order instead of charging a different amount.
 *
 * List the products on a Print API account with
 * `PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs poster`.
 */

export type ProductKind = 'poster'

/** Paper sizes (keys of PAPERS) that can be ordered as a print. The other sizes stay download-only. */
export const PRINT_SIZES = ['a4', 'a3', 'a2', '50x70'] as const
export type PrintSize = (typeof PRINT_SIZES)[number]

export const isPrintSize = (paper: string): paper is PrintSize => (PRINT_SIZES as readonly string[]).includes(paper)

/** Price in euros incl. VAT per product and size. */
const PRICES: Record<ProductKind, Record<PrintSize, number>> = {
  poster: { a4: 19.95, a3: 24.95, a2: 34.95, '50x70': 39.95 },
}

export interface PrintApiOption { id: string; value: string }

/**
 * The Print API product behind each size. `bleed` (mm per side) is what Print API's
 * file spec asks on top of the trim size: A4 and A3 files must be 216 × 303 and
 * 303 × 426 mm. Paper: 210 g matte for A4/A3, 210 g gloss for A2 (the default would
 * be 140 g), Print API's standard poster paper for 50 × 70 (it has no paper choice).
 */
const PRINT_SPECS: Record<PrintSize, { productId: string; options?: PrintApiOption[]; bleed: number }> = {
  a4: { productId: 'poster_a4_sta', options: [{ id: 'paper', value: 'uncoated_210' }], bleed: 3 },
  a3: { productId: 'poster_a3_sta', options: [{ id: 'paper', value: 'uncoated_210' }], bleed: 3 },
  a2: { productId: 'poster_a2_sta', options: [{ id: 'finish', value: 'laminate_gloss' }], bleed: 0 },
  '50x70': { productId: 'poster_50x70', bleed: 0 },
}

export const PRODUCTS: Record<ProductKind, { name: { en: string; nl: string } }> = {
  poster: { name: { en: 'Art print', nl: 'Kunstprint' } },
}

/** The paper, as told to the customer, per size. */
export function productDetail(size: PrintSize, lang: 'en' | 'nl'): string {
  const paper = size === 'a4' || size === 'a3'
    ? { en: 'Matte paper, 210 g/m²', nl: 'Mat papier, 210 g/m²' }
    : size === 'a2'
      ? { en: 'Gloss paper, 210 g/m²', nl: 'Glanzend papier, 210 g/m²' }
      : { en: 'Poster paper', nl: 'Posterpapier' }
  return `${paper[lang]} · ${lang === 'nl' ? 'gedrukt en verzonden vanuit Nederland' : 'printed and shipped from the Netherlands'}`
}

export function unitPrice(kind: ProductKind, size: PrintSize): number {
  return PRICES[kind][size]
}

/** The Print API product and options for a print, as sent in quotes and orders. */
export function printApiItem(_kind: ProductKind, size: PrintSize): { productId: string; options?: PrintApiOption[] } {
  const { productId, options } = PRINT_SPECS[size]
  return options ? { productId, options } : { productId }
}

/** Bleed in mm on each side that the print file needs. */
export const printBleed = (size: PrintSize) => PRINT_SPECS[size].bleed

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

/** "Art print" */
export const productLine = (lang: 'en' | 'nl', product: ProductKind) => PRODUCTS[product]?.name[lang] ?? PRODUCTS.poster.name[lang]
