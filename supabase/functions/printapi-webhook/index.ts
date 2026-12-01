// Print API's webhook (portal → Applications → Configure → webhook URL):
//   https://<project-ref>.supabase.co/functions/v1/printapi-webhook
// Print API POSTs `orderId=<id>` (form-encoded) whenever an order or payment status
// changes. The body is only a hint: the status is always fetched from Print API
// itself, so a forged call changes nothing. Any non-200 makes Print API retry.

import { admin, printApi, PrintApiError, syncOrder, type PrintApiOrder } from '../_shared/printapi.ts'

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const raw = await req.text()
  const type = req.headers.get('content-type') ?? ''
  let orderId: string | null = null
  try {
    orderId = type.includes('json') ? String(JSON.parse(raw).orderId ?? '') : new URLSearchParams(raw).get('orderId')
  } catch { /* fall through */ }
  if (!orderId || !/^[A-Za-z0-9_-]{1,40}$/.test(orderId)) return new Response('Missing orderId', { status: 400 })

  try {
    const o = await printApi<PrintApiOrder>('GET', `/orders/${encodeURIComponent(orderId)}`)
    await syncOrder(admin(), o)
    return new Response('ok')
  } catch (e) {
    // an order we never placed (or another application's): nothing to retry
    if (e instanceof PrintApiError && e.status === 404) return new Response('Unknown order')
    console.error('webhook failed', orderId, e)
    return new Response('Retry later', { status: 503 })
  }
})
