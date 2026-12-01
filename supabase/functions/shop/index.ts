// The shop's server side: the `ShopApi` in src/shop/api.ts calls this with
// { action: 'quote' | 'create-order' | 'get-order', ... }. Print files are uploaded by
// the browser to the private `print-files` bucket; this function hands Print API a
// signed URL to each one.
//
// Secrets: PRINTAPI_CLIENT_ID, PRINTAPI_CLIENT_SECRET, optional PRINTAPI_BASE_URL (see
// ../_shared/printapi.ts) and SITE_ORIGINS, a comma-separated list of the origins the
// customer may be sent back to after paying (e.g. https://printmade.example,http://localhost:5174).

import { admin, paymentStatus, printApi, PrintApiError, syncOrder, type PrintApiOrder } from '../_shared/printapi.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class BadRequest extends Error {
  /** `extra` is sent along with `error`, e.g. which cart line it is about */
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) { super(message) }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const num = (v: number | string | undefined | null) => (v === undefined || v === null ? NaN : Number(v))

/* ---------------- input checks ---------------- */

const COUNTRY = /^[A-Z]{2}$/
const PRODUCT = /^[A-Za-z0-9_.-]{1,64}$/
const PRINT_FILE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,120}\.pdf$/
const MAX_LINES = 20, MAX_QUANTITY = 10

function str(v: unknown, field: string, max = 100, optional = false): string | undefined {
  if (optional && (v === undefined || v === null || v === '')) return undefined
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new BadRequest(`Invalid ${field}`)
  return v.trim()
}

function items(v: unknown, withFiles: boolean) {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_LINES) throw new BadRequest('Invalid items')
  return v.map((i) => {
    if (typeof i?.productId !== 'string' || !PRODUCT.test(i.productId)) throw new BadRequest('Invalid productId')
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_QUANTITY) throw new BadRequest('Invalid quantity')
    if (withFiles && (typeof i.printFile !== 'string' || !PRINT_FILE.test(i.printFile))) throw new BadRequest('Invalid printFile')
    return { productId: i.productId as string, ...options(i.options), ...pageCount(i.pageCount), quantity: i.quantity as number, printFile: i.printFile as string }
  })
}

/** Pages for products with a variable page count, e.g. framed prints (1–10). */
function pageCount(v: unknown): { pageCount?: number } {
  if (v === undefined || v === null) return {}
  if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 10) throw new BadRequest('Invalid pageCount')
  return { pageCount: v as number }
}

/** Print API product options, e.g. [{ id: 'paper', value: 'uncoated_210' }]. */
function options(v: unknown): { options?: { id: string; value: string }[] } {
  if (v === undefined || v === null) return {}
  if (!Array.isArray(v) || v.length > 5) throw new BadRequest('Invalid options')
  return {
    options: v.map((o) => {
      if (typeof o?.id !== 'string' || typeof o?.value !== 'string' || !PRODUCT.test(o.id) || !PRODUCT.test(o.value)) throw new BadRequest('Invalid option')
      return { id: o.id as string, value: o.value as string }
    }),
  }
}

function address(v: unknown, field: string) {
  const a = (v ?? {}) as Record<string, unknown>
  const country = str(a.country, `${field}.country`, 2)!.toUpperCase()
  if (!COUNTRY.test(country)) throw new BadRequest(`Invalid ${field}.country`)
  const state = str(a.state, `${field}.state`, 2, true)?.toUpperCase()
  if (country === 'US' && !state) throw new BadRequest(`Missing ${field}.state`)
  return {
    name: str(a.name, `${field}.name`)!,
    line1: str(a.line1, `${field}.line1`)!,
    line2: str(a.line2, `${field}.line2`, 100, true),
    postCode: str(a.postCode, `${field}.postCode`, 20)!,
    city: str(a.city, `${field}.city`)!,
    country,
    ...(country === 'US' ? { state } : {}),
  }
}

function returnUrl(v: unknown): string {
  const raw = str(v, 'returnUrl', 300)!
  let url: URL
  try { url = new URL(raw) } catch { throw new BadRequest('Invalid returnUrl') }
  const allowed = (Deno.env.get('SITE_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const ok = allowed.length ? allowed.includes(url.origin) : url.protocol === 'https:' || url.hostname === 'localhost'
  if (!ok) throw new BadRequest('returnUrl is not on this site')
  return raw
}

/** Our own order id: unguessable, so knowing it is what lets someone see the order's status. */
function newOrderId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return `PM-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')}`
}

/* ---------------- actions ---------------- */

async function quote(body: Record<string, unknown>) {
  const country = str(body.country, 'country', 2)!.toUpperCase()
  if (!COUNTRY.test(country)) throw new BadRequest('Invalid country')
  const lines = items(body.items, false).map(({ productId, options, pageCount, quantity }) => ({ productId, options, pageCount, quantity }))
  const q = await printApi<{ payment: number | string }>('POST', '/shipping/quote', { country, items: lines })
  return { shipping: num(q.payment) }
}

async function createOrder(body: Record<string, unknown>, req: Request) {
  const db = admin()
  const email = str(body.email, 'email', 200)!
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequest('Invalid email')
  const shipping = address(body.shipping, 'shipping')
  const billing = address(body.billing, 'billing')
  const lines = items(body.items, true)
  const back = returnUrl(body.returnUrl)
  const expectedTotal = num(body.expectedTotal as number)
  if (!Number.isFinite(expectedTotal) || expectedTotal <= 0) throw new BadRequest('Invalid expectedTotal')

  // The account comes from the caller's session, never from the request body.
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  const userId = jwt ? (await db.auth.getUser(jwt)).data.user?.id ?? null : null

  // Print API downloads the files itself, usually within minutes; a week leaves room for retries.
  // A file can be gone when the print sat in a cart longer than cleanup-print-files keeps it.
  const files = await Promise.all(lines.map(async (l, line) => {
    const { data, error } = await db.storage.from('print-files').createSignedUrl(l.printFile, 7 * 24 * 3600)
    if (error || !data) throw new BadRequest('print-file-missing', 400, { line })
    return data.signedUrl
  }))

  const id = newOrderId()
  const order = await printApi<PrintApiOrder>('POST', '/orders', {
    id,
    email,
    items: lines.map((l, i) => ({ productId: l.productId, options: l.options, pageCount: l.pageCount, quantity: l.quantity, files: { content: files[i] } })),
    shipping: { address: shipping },
  })
  const { error: insertError } = await db.from('shop_orders').insert({
    id, printapi_id: order.id, user_id: userId, email, status: order.status,
    items: lines, shipping_address: shipping, expected_total: expectedTotal,
  })
  // Without the row the customer could pay but never see the order (get-order and the
  // webhook both look it up), so stop here instead of sending them to the payment page.
  if (insertError) {
    console.error('shop_orders insert failed; cancelling', id, order.id, insertError)
    await printApi('POST', `/orders/${encodeURIComponent(order.id)}/cancellation`, { reason: 'Could not record order' }).catch((e) => console.error(e))
    throw new Error(`shop_orders insert failed for ${id}`)
  }

  const setupUrl = order.checkout?.setupUrl
  if (!setupUrl) throw new Error(`Order ${order.id} has no checkout.setupUrl; is the payment screen enabled for this application?`)
  const checkout = await printApi<{ status: string; amount: number | string; paymentUrl: string }>('POST', setupUrl, {
    returnUrl: back + id,
    billing: { address: billing },
  })

  // The customer saw prices from src/shop/catalog.ts; Print API charges the sale prices
  // set in its portal. If they differ, cancel rather than charge something else.
  const amount = num(checkout.amount)
  if (Math.abs(amount - expectedTotal) > 0.01) {
    console.error(`Order ${id}: Print API amount ${amount} ≠ expected ${expectedTotal}; cancelling`)
    await printApi('POST', `/orders/${encodeURIComponent(order.id)}/cancellation`, { reason: 'Price mismatch' }).catch((e) => console.error(e))
    await db.from('shop_orders').update({ status: 'Cancelled', checkout_status: 'Cancelled', amount, updated_at: new Date().toISOString() }).eq('id', id)
    throw new BadRequest('prices-changed', 409)
  }
  await db.from('shop_orders').update({ amount, checkout_status: checkout.status, payment_url: checkout.paymentUrl, updated_at: new Date().toISOString() }).eq('id', id)
  return { orderId: id, paymentUrl: checkout.paymentUrl }
}

async function getOrder(body: Record<string, unknown>) {
  const id = str(body.id, 'id', 40)!
  const db = admin()
  const { data: row, error } = await db.from('shop_orders').select('printapi_id').eq('id', id).maybeSingle()
  if (error) throw error
  if (!row) throw new BadRequest('Order not found', 404)
  const o = await printApi<PrintApiOrder>('GET', `/orders/${encodeURIComponent(row.printapi_id)}`)
  await syncOrder(db, o).catch((e) => console.error('sync failed', id, e))
  const checkoutStatus = paymentStatus(o)
  return {
    id,
    checkoutStatus,
    status: o.status,
    paymentUrl: checkoutStatus === 'Open' ? o.checkout?.paymentUrl ?? undefined : undefined,
    trackingUrl: o.trackingUrl ?? undefined,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const body = await req.json().catch(() => { throw new BadRequest('Invalid JSON') }) as Record<string, unknown>
    switch (body.action) {
      case 'quote': return json(await quote(body))
      case 'create-order': return json(await createOrder(body, req))
      case 'get-order': return json(await getOrder(body))
      default: throw new BadRequest('Unknown action')
    }
  } catch (e) {
    if (e instanceof BadRequest) return json({ ...e.extra, error: e.message }, e.status)
    console.error(e)
    // Print API's 4xx usually means bad input (an address it rejects, an unknown product)
    if (e instanceof PrintApiError && e.status >= 400 && e.status < 500) return json({ error: 'Rejected by the print service' }, 422)
    return json({ error: 'Something went wrong' }, 502)
  }
})
