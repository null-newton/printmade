// Print API client for the Edge Functions (docs/printapi/). The client id and secret
// are Supabase secrets and never reach the browser:
//   supabase secrets set PRINTAPI_CLIENT_ID=… PRINTAPI_CLIENT_SECRET=…
// PRINTAPI_BASE_URL defaults to the test environment; set it to the live URL Print API
// gives you with your live account.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const BASE = (Deno.env.get('PRINTAPI_BASE_URL') ?? 'https://test.printapi.nl/v2').replace(/\/+$/, '')

let token: { value: string; expires: number } | null = null

async function accessToken(): Promise<string> {
  if (token && token.expires > Date.now() + 60_000) return token.value
  const id = Deno.env.get('PRINTAPI_CLIENT_ID'), secret = Deno.env.get('PRINTAPI_CLIENT_SECRET')
  if (!id || !secret) throw new Error('PRINTAPI_CLIENT_ID / PRINTAPI_CLIENT_SECRET are not set')
  const res = await fetch(`${BASE}/oauth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
  })
  if (!res.ok) throw new PrintApiError(res.status, `oauth: ${await res.text()}`)
  const data = await res.json() as { access_token: string; expires_in: number }
  token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 }
  return token.value
}

export class PrintApiError extends Error {
  constructor(public status: number, message: string) { super(`Print API ${status}: ${message}`) }
}

/** A call to Print API. `path` is relative to the base URL, or a full URL it handed out (setupUrl). */
export async function printApi<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const url = path.startsWith('https://') ? path : `${BASE}${path}`
  if (!url.startsWith(`${BASE}/`)) throw new Error(`Refusing to call ${url}`)
  const send = async () => fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  let res = await send()
  if (res.status === 401) { token = null; res = await send() }
  const text = await res.text()
  if (!res.ok) throw new PrintApiError(res.status, text)
  return (text ? JSON.parse(text) : null) as T
}

export type CheckoutStatus = 'Open' | 'Successful' | 'Cancelled'
export type FulfilmentStatus = 'Created' | 'Processing' | 'Shipped' | 'Cancelled'

export interface PrintApiOrder {
  id: string
  status: FulfilmentStatus
  trackingUrl?: string | null
  checkout?: { status: CheckoutStatus; amount: number | string; paymentUrl?: string; setupUrl?: string } | null
}

/** Service-role client: the orders table is written only from here. */
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

/**
 * The payment status as the customer should see it. A cancelled order keeps
 * `checkout.status` "Open" at Print API (seen in the test environment), but can no
 * longer be paid.
 */
export function paymentStatus(o: PrintApiOrder): CheckoutStatus {
  const s = o.checkout?.status ?? 'Open'
  return s === 'Open' && o.status === 'Cancelled' ? 'Cancelled' : s
}

/** Copy Print API's view of an order onto its row in public.shop_orders. */
export async function syncOrder(db: ReturnType<typeof admin>, o: PrintApiOrder) {
  const checkout = paymentStatus(o)
  const { error } = await db.from('shop_orders').update({
    status: o.status,
    checkout_status: checkout,
    payment_url: checkout === 'Open' ? o.checkout?.paymentUrl ?? null : null,
    tracking_url: o.trackingUrl ?? null,
    updated_at: new Date().toISOString(),
  }).eq('printapi_id', o.id)
  if (error) throw error
}
