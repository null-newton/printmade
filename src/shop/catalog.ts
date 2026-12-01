import { PAPERS } from '../posters/print'

/**
 * What Printmade sells, produced and shipped by Print API (printapi.nl): every poster as
 * an art print on paper, as a framed print, or as a textile poster. Each product has its
 * own sizes (Print API has no square paper posters and no A-size frames, for instance);
 * a size no product offers, like 50 × 50 cm or the inch sizes, stays download-only.
 *
 * Prices are what the customer pays, in euros including VAT. Print API's payment page
 * charges the sale prices set in its portal (manage/productoffers): the product's price
 * plus the price of each option. Those must add up to `price` below, or the `shop`
 * function cancels the order instead of charging a different amount.
 *
 * List the products on a Print API account with
 * `PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=… node scripts/printapi-products.mjs poster`;
 * the portal's product page (manage/productspecifications?productId=…) shows each
 * product's file size, bleed and options.
 */

export interface PrintApiOption { id: string; value: string }

interface PrintSpec {
  productId: string
  options?: PrintApiOption[]
  /** for products with a variable page count (framed prints take 1–10), the pages sent */
  pageCount?: number
  /** mm per side that Print API's file spec asks on top of the trim size */
  bleed: number
  /** euros incl. VAT */
  price: number
}

/**
 * The Print API product behind each product and size (keys of PAPERS).
 * - poster: 210 g matte for A4/A3 (their files must be 216 × 303 and 303 × 426 mm),
 *   210 g gloss for A2 (the default would be 140 g), standard poster paper for 50 × 70
 *   (it has no paper choice).
 * - framed: "Foto in lijst". No options (Print API picks the frame); the file is the
 *   exact frame size, no bleed. It takes 1–10 pages, so the line must say `pageCount: 1`
 *   or Print API rejects it.
 * - textile: cotton, delivered with wooden hanger bars; 3 mm bleed.
 */
const SPECS = {
  poster: {
    a4: { productId: 'poster_a4_sta', options: [{ id: 'paper', value: 'uncoated_210' }], bleed: 3, price: 19.95 },
    a3: { productId: 'poster_a3_sta', options: [{ id: 'paper', value: 'uncoated_210' }], bleed: 3, price: 24.95 },
    a2: { productId: 'poster_a2_sta', options: [{ id: 'finish', value: 'laminate_gloss' }], bleed: 0, price: 34.95 },
    '50x70': { productId: 'poster_50x70', bleed: 0, price: 39.95 },
  },
  framed: {
    '30x40': { productId: 'foto_in_lijst_30x40', pageCount: 1, bleed: 0, price: 29.99 },
    '40x50': { productId: 'foto_in_lijst_40x50', pageCount: 1, bleed: 0, price: 39.99 },
    '50x70': { productId: 'foto_in_lijst_50x70', pageCount: 1, bleed: 0, price: 52.99 },
  },
  textile: {
    sq30: { productId: 'textielposter_30x30_vierkant', bleed: 3, price: 18.99 },
    sq40: { productId: 'textielposter_40x40_vierkant', bleed: 3, price: 23.99 },
    sq60: { productId: 'textielposter_60x60_vierkant', bleed: 3, price: 33.99 },
  },
} satisfies Record<string, Record<string, PrintSpec>>

export type ProductKind = keyof typeof SPECS
/** Paper sizes (keys of PAPERS) that at least one product is sold in. */
export type PrintSize = { [K in ProductKind]: keyof (typeof SPECS)[K] }[ProductKind] & string

export const PRODUCT_KINDS = Object.keys(SPECS) as ProductKind[]

const spec = (kind: string, size: string): PrintSpec | undefined =>
  (SPECS as Record<string, Record<string, PrintSpec>>)[kind]?.[size]

/** The sizes a product is sold in, smallest first. */
export const productSizes = (kind: ProductKind) => Object.keys(SPECS[kind]) as PrintSize[]

/** True if `kind` is sold in `size`. */
export const isOrderable = (kind: string, size: string): size is PrintSize => spec(kind, size) !== undefined

/** True if any product is sold in this paper size. */
export const isPrintSize = (paper: string): paper is PrintSize => PRODUCT_KINDS.some((k) => isOrderable(k, paper))

export const PRODUCTS: Record<ProductKind, { name: { en: string; nl: string }; short: { en: string; nl: string } }> = {
  poster: { name: { en: 'Art print', nl: 'Kunstprint' }, short: { en: 'Print', nl: 'Print' } },
  framed: { name: { en: 'Framed print', nl: 'Ingelijste print' }, short: { en: 'Framed', nl: 'Ingelijst' } },
  textile: { name: { en: 'Textile poster', nl: 'Textielposter' }, short: { en: 'Textile', nl: 'Textiel' } },
}

/** What the customer gets, per product and size. */
export function productDetail(kind: ProductKind, size: PrintSize, lang: 'en' | 'nl'): string {
  const what = kind === 'framed'
    ? { en: 'Printed and framed, ready to hang', nl: 'Gedrukt en ingelijst, klaar om op te hangen' }
    : kind === 'textile'
      ? { en: 'Sturdy cotton with wooden hanger bars', nl: 'Stevig katoen met houten posterlatten' }
      : size === 'a4' || size === 'a3'
        ? { en: 'Matte paper, 210 g/m²', nl: 'Mat papier, 210 g/m²' }
        : size === 'a2'
          ? { en: 'Gloss paper, 210 g/m²', nl: 'Glanzend papier, 210 g/m²' }
          : { en: 'Poster paper', nl: 'Posterpapier' }
  return `${what[lang]} · ${lang === 'nl' ? 'gedrukt en verzonden vanuit Nederland' : 'printed and shipped from the Netherlands'}`
}

export function unitPrice(kind: ProductKind, size: PrintSize): number {
  const s = spec(kind, size)
  if (!s) throw new Error(`${kind} is not sold in ${size}`)
  return s.price
}

/** The Print API product and options for a print, as sent in quotes and orders. */
export function printApiItem(kind: ProductKind, size: PrintSize): { productId: string; options?: PrintApiOption[]; pageCount?: number } {
  const { productId, options, pageCount } = spec(kind, size)!
  return { productId, ...(options ? { options } : {}), ...(pageCount ? { pageCount } : {}) }
}

/** Bleed in mm on each side that the print file needs. */
export const printBleed = (kind: ProductKind, size: PrintSize) => spec(kind, size)!.bleed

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

/** "Art print", "Framed print", … */
export const productLine = (lang: 'en' | 'nl', product: ProductKind) => PRODUCTS[product]?.name[lang] ?? PRODUCTS.poster.name[lang]
