import { useEffect, useState } from 'react'
import { shopApi } from './api'
import type { CartItem } from './cart'
import { printApiProductId } from './catalog'
import { localStore } from './store'

/** The country shipping is estimated for, shared with the checkout form. */
export const shipCountry = localStore<string>('ship-country', 'NL')

/** Shipping for the cart and a country, from shopApi.quote; null while loading. */
export function useShippingQuote(items: CartItem[], country: string) {
  const [quote, setQuote] = useState<{ key: string; shipping: number | null }>({ key: '', shipping: null })
  const lines = items.map((i) => ({ productId: printApiProductId(i.product, i.size, i.frame), quantity: i.quantity }))
  const key = `${country}|${JSON.stringify(lines)}`
  useEffect(() => {
    const cut = key.indexOf('|')
    const c = key.slice(0, cut), ls = JSON.parse(key.slice(cut + 1)) as typeof lines
    if (ls.length === 0) return
    let live = true
    shopApi.quote(c, ls).then((q) => live && setQuote({ key, shipping: q.shipping }), () => live && setQuote({ key, shipping: null }))
    return () => { live = false }
  }, [key])
  return quote.key === key ? quote.shipping : null
}

