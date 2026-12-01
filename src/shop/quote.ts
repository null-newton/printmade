import { useEffect, useState } from 'react'
import { shopApi } from './api'
import type { CartItem } from './cart'
import { printApiItem } from './catalog'
import { localStore } from './store'

/** The country shipping is estimated for, shared with the checkout form. */
export const shipCountry = localStore<string>('ship-country', 'NL')

/**
 * Shipping for the cart and a country, from shopApi.quote. `shipping` is null while
 * loading or after a failure; `failed` tells the two apart and `retry` asks again.
 */
export function useShippingQuote(items: CartItem[], country: string) {
  const [quote, setQuote] = useState<{ key: string; shipping: number | null; failed: boolean }>({ key: '', shipping: null, failed: false })
  const [attempt, setAttempt] = useState(0)
  const lines = items.map((i) => ({ ...printApiItem(i.product, i.size), quantity: i.quantity }))
  const key = `${country}|${JSON.stringify(lines)}`
  useEffect(() => {
    const cut = key.indexOf('|')
    const c = key.slice(0, cut), ls = JSON.parse(key.slice(cut + 1)) as typeof lines
    if (ls.length === 0) return
    let live = true
    shopApi.quote(c, ls).then(
      (q) => live && setQuote({ key, shipping: q.shipping, failed: false }),
      (e) => { console.error('Shipping quote failed', e); if (live) setQuote({ key, shipping: null, failed: true }) },
    )
    return () => { live = false }
  }, [key, attempt])
  const current = quote.key === key
  return {
    shipping: current ? quote.shipping : null,
    failed: current && quote.failed,
    retry: () => { setQuote((q) => ({ ...q, key: '' })); setAttempt((n) => n + 1) },
  }
}
