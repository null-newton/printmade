import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { PrintApiOption } from './catalog'
import { localStore } from './store'

/**
 * Everything the shop needs from a server, in one interface. Print API's secret
 * may never reach the browser, so the real implementation calls a Supabase Edge
 * Function (`shop`) that talks to Print API; until that exists, a mock stands in
 * that behaves the same way, including a fake payment page.
 *
 * Pick the backend with VITE_SHOP_BACKEND: `mock` (default) or `supabase`.
 *
 * The flow, following Print API's "Betaal-links" (payment option 1):
 * 1. uploadPrintFile: the print-ready PDF, when a print goes into the cart
 * 2. quote: shipping for the cart and a country (Print API POST /shipping/quote → `payment`)
 * 3. createOrder: POST /orders, then POST billing + returnUrl to the order's
 *    `checkout.setupUrl`; returns the `paymentUrl` the customer is sent to
 * 4. getOrder: GET /orders/{id} when the customer is back on `returnUrl`
 *    (`checkout.status` Open / Successful / Cancelled, `status` Created / Processing / Shipped / Cancelled)
 */

export interface Address {
  name: string
  line1: string
  line2?: string
  postCode: string
  city: string
  /** ISO 3166-1 alpha-2 */
  country: string
  /** ISO 3166-2:US, US only */
  state?: string
}

export interface OrderLine {
  productId: string
  options?: PrintApiOption[]
  pageCount?: number
  quantity: number
  /** what uploadPrintFile returned */
  printFile: string
}

export interface CreateOrderRequest {
  email: string
  shipping: Address
  billing: Address
  items: OrderLine[]
  /** where Print API sends the customer after paying or cancelling; the order id is appended */
  returnUrl: string
  /** the logged-in account, if any, so orders can be listed per account later */
  userId?: string
  /** totals the customer saw, so the server can refuse an order whose prices changed */
  expectedTotal: number
}

export type CheckoutStatus = 'Open' | 'Successful' | 'Cancelled'
export type FulfilmentStatus = 'Created' | 'Processing' | 'Shipped' | 'Cancelled'

export interface OrderStatus {
  id: string
  checkoutStatus: CheckoutStatus
  status: FulfilmentStatus
  /** still valid for 24 h while the payment is Open */
  paymentUrl?: string
  trackingUrl?: string
}

export interface ShopApi {
  uploadPrintFile(file: Blob, name: string): Promise<string>
  /** shipping and handling in euros incl. VAT */
  quote(country: string, items: { productId: string; options?: PrintApiOption[]; pageCount?: number; quantity: number }[]): Promise<{ shipping: number }>
  createOrder(req: CreateOrderRequest): Promise<{ orderId: string; paymentUrl: string }>
  getOrder(id: string): Promise<OrderStatus>
}

/** Links inside this hash-routed site. */
export const siteUrl = (hash: string) => `${window.location.origin}${window.location.pathname}#/${hash}`

/* ---------------- mock ---------------- */

const mockOrders = localStore<Record<string, OrderStatus & { returnUrl: string; createdAt: number }>>('mock-orders', {})
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const ZONES: [string[], number][] = [
  [['NL'], 4.95],
  [['BE', 'DE', 'LU'], 7.95],
  [['FR', 'AT', 'DK', 'ES', 'IT', 'PT', 'IE', 'SE', 'FI', 'PL', 'CZ'], 9.95],
  [['GB', 'CH', 'NO'], 14.95],
]

const mockApi: ShopApi = {
  async uploadPrintFile(file, name) {
    await wait(300)
    return `mock-file:${name}:${file.size}`
  },
  async quote(country, items) {
    await wait(250)
    const base = ZONES.find(([cs]) => cs.includes(country))?.[1] ?? 19.95
    const large = items.filter((i) => /a2|50x70|40x50|60x60/.test(i.productId)).reduce((s, i) => s + i.quantity, 0)
    return { shipping: Math.round((base + Math.max(0, large - 1) * 1.5) * 100) / 100 }
  },
  async createOrder(req) {
    await wait(600)
    const id = `PM-${Date.now().toString(36).toUpperCase()}`
    const paymentUrl = siteUrl(`pay/${id}`)
    mockOrders.set((o) => ({ ...o, [id]: { id, checkoutStatus: 'Open', status: 'Created', paymentUrl, returnUrl: req.returnUrl + id, createdAt: Date.now() } }))
    return { orderId: id, paymentUrl }
  },
  async getOrder(id) {
    await wait(300)
    const o = mockOrders.get()[id]
    if (!o) throw new Error('Order not found')
    // a paid mock order moves on to production after a minute and ships after five
    const age = Date.now() - o.createdAt
    const status: FulfilmentStatus = o.checkoutStatus !== 'Successful' ? o.status : age > 300_000 ? 'Shipped' : age > 60_000 ? 'Processing' : 'Created'
    return { id, checkoutStatus: o.checkoutStatus, status, paymentUrl: o.checkoutStatus === 'Open' ? o.paymentUrl : undefined, trackingUrl: status === 'Shipped' ? 'https://www.postnl.nl/' : undefined }
  },
}

/** The mock's stand-in for Print API's payment page: settle the payment and return to returnUrl. */
export function mockSettlePayment(id: string, paid: boolean): string | null {
  const o = mockOrders.get()[id]
  if (!o) return null
  mockOrders.set((all) => ({ ...all, [id]: { ...o, checkoutStatus: paid ? 'Successful' : 'Cancelled', status: paid ? 'Created' : 'Cancelled', createdAt: Date.now() } }))
  return o.returnUrl
}

/* ---------------- Supabase Edge Function ---------------- */

/**
 * An error the `shop` function answered with: `message` is its `error` field (e.g.
 * 'prices-changed', or 'print-file-missing' with the cart `line` in `data`).
 */
export class ShopError extends Error {
  status: number
  data: Record<string, unknown>
  constructor(message: string, status: number, data: Record<string, unknown> = {}) { super(message); this.status = status; this.data = data }
}

async function call<T>(action: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke('shop', { body: { action, ...body } })
  if (error) {
    // on a non-2xx answer supabase-js only says so; the function's own message is in the response
    if (error instanceof FunctionsHttpError) {
      const res = error.context as Response
      const payload = await res.json().catch(() => null) as ({ error?: unknown } & Record<string, unknown>) | null
      if (typeof payload?.error === 'string') throw new ShopError(payload.error, res.status, payload)
    }
    throw error
  }
  return data as T
}

const remoteApi: ShopApi = {
  async uploadPrintFile(file, name) {
    const path = `${crypto.randomUUID()}/${name}`
    const { error } = await supabase.storage.from('print-files').upload(path, file, { contentType: file.type || 'application/pdf' })
    if (error) throw error
    return path
  },
  quote: (country, items) => call('quote', { country, items }),
  createOrder: (req) => call('create-order', req),
  getOrder: (id) => call('get-order', { id }),
}

export const SHOP_BACKEND = (import.meta.env.VITE_SHOP_BACKEND as string | undefined) === 'supabase' ? 'supabase' : 'mock'
export const shopApi: ShopApi = SHOP_BACKEND === 'supabase' ? remoteApi : mockApi
