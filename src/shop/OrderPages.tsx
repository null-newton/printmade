import { useEffect, useState } from 'react'
import { ArrowRight, Check, CircleX, Clock, CreditCard, ExternalLink, Factory, Loader2, Package, ShoppingBag, Truck } from 'lucide-react'
import { useLang, useT } from '../i18n/LanguageContext'
import { BRAND } from '../lib/brand'
import { posterType } from '../posters/registry'
import { mockSettlePayment, shopApi, type OrderStatus } from './api'
import { getCart, removeFromCart } from './cart'
import { CartThumb } from './CartPage'
import { countryName, formatPrice, productLine, sizeLabel } from './catalog'
import { getOrderRecord, updateOrderStatus, useOrders, type PlacedOrder } from './orders'
import { ShopShell, Steps } from './ui'

const STR = {
  en: {
    loading: 'Checking your order…', notFound: 'We couldn’t find this order.', notFoundLead: 'Check the order number in the link, or contact us with it.',
    order: 'Order', thanks: (n: string) => (n ? `Thank you, ${n}!` : 'Thank you!'), paidLead: () => 'Your payment went through. Keep your order number: this page shows how your order is doing, and you can always find it again under “Your orders” in this browser.',
    open: 'Waiting for your payment', openLead: 'We haven’t received your payment yet. If you already paid, this page updates by itself in a moment.', continuePay: 'Continue to payment',
    cancelled: 'Payment cancelled', cancelledLead: 'Nothing was charged. Your prints are still in your cart.', backCart: 'Back to cart',
    paid: 'Paid', production: 'In production', shipped: 'Shipped', track: 'Track your parcel',
    items: 'Items', shipTo: 'Shipping to', subtotal: 'Subtotal', shipping: 'Shipping', total: 'Total',
    another: 'Design another product', allOrders: 'Your orders',
    ordersTitle: 'Your orders', ordersLead: 'Orders placed from this browser.', noOrders: 'No orders yet.', browse: 'Browse products',
    st: { Open: 'Awaiting payment', Cancelled: 'Cancelled', Created: 'Paid', Processing: 'In production', Shipped: 'Shipped' } as Record<string, string>,
    payTitle: 'Test payment', payLead: 'This page stands in for Print API’s payment page while the shop runs in test mode.', payYes: 'Pay', payNo: 'Cancel payment', payMissing: 'This test order no longer exists.',
  },
  nl: {
    loading: 'Je bestelling controleren…', notFound: 'We vinden deze bestelling niet.', notFoundLead: 'Controleer het bestelnummer in de link, of neem contact op en vermeld het.',
    order: 'Bestelling', thanks: (n: string) => (n ? `Bedankt, ${n}!` : 'Bedankt!'), paidLead: () => 'Je betaling is gelukt. Bewaar je bestelnummer: op deze pagina volg je je bestelling, en je vindt hem altijd terug onder “Je bestellingen” in deze browser.',
    open: 'We wachten op je betaling', openLead: 'We hebben je betaling nog niet ontvangen. Heb je al betaald, dan werkt deze pagina zichzelf zo bij.', continuePay: 'Verder met betalen',
    cancelled: 'Betaling geannuleerd', cancelledLead: 'Er is niets afgeschreven. Je prints staan nog in je winkelmand.', backCart: 'Terug naar winkelmand',
    paid: 'Betaald', production: 'In productie', shipped: 'Verzonden', track: 'Volg je pakket',
    items: 'Artikelen', shipTo: 'Verzenden naar', subtotal: 'Subtotaal', shipping: 'Verzending', total: 'Totaal',
    another: 'Nog een product ontwerpen', allOrders: 'Je bestellingen',
    ordersTitle: 'Je bestellingen', ordersLead: 'Bestellingen geplaatst vanuit deze browser.', noOrders: 'Nog geen bestellingen.', browse: 'Producten bekijken',
    st: { Open: 'Wacht op betaling', Cancelled: 'Geannuleerd', Created: 'Betaald', Processing: 'In productie', Shipped: 'Verzonden' } as Record<string, string>,
    payTitle: 'Testbetaling', payLead: 'Deze pagina vervangt de betaalpagina van Print API zolang de winkel in testmodus draait.', payYes: 'Betalen', payNo: 'Betaling annuleren', payMissing: 'Deze testbestelling bestaat niet meer.',
  },
}

const statusLabel = (st: Record<string, string>, s: PlacedOrder['lastStatus']) => (!s ? '' : s.checkout === 'Successful' ? st[s.status] : st[s.checkout])

/** What the customer lands on after Print API's payment page (the returnUrl): #/order/<id>. */
export function OrderPage({ id }: { id: string }) {
  const t = useT(STR)
  const [status, setStatus] = useState<OrderStatus | null>(null)
  const [failed, setFailed] = useState(false)
  useOrders() // re-render when the record's status changes
  const record = getOrderRecord(id)

  useEffect(() => {
    let live = true
    let timer: ReturnType<typeof setTimeout>
    const started = Date.now()
    let errors = 0, shown = false
    const load = async () => {
      try {
        const s = await shopApi.getOrder(id)
        if (!live) return
        setStatus(s)
        shown = true
        updateOrderStatus(id, s.checkoutStatus, s.status)
        // paid: the prints have left the cart
        if (s.checkoutStatus === 'Successful') {
          const ids = new Set(getOrderRecord(id)?.cartItemIds ?? [])
          getCart().filter((i) => ids.has(i.id)).forEach((i) => removeFromCart(i.id))
        }
        errors = 0
        // keep checking while the payment is pending (quickly at first: the customer has just
        // come back from paying), and slowly while the order is on its way; a page left open
        // stops after half an hour and picks up again when reloaded
        const age = Date.now() - started
        if (age > 30 * 60_000) return
        if (s.checkoutStatus === 'Open') timer = setTimeout(load, age < 2 * 60_000 ? 4000 : 30000)
        else if (s.checkoutStatus === 'Successful' && s.status !== 'Shipped') timer = setTimeout(load, 30000)
      } catch (e) {
        console.error('getOrder failed', e)
        if (!live) return
        // a hiccup while already showing the order: try again a few times before giving up
        if (shown && ++errors <= 3 && Date.now() - started < 30 * 60_000) timer = setTimeout(load, 5000 * errors)
        else setFailed(true)
      }
    }
    void load()
    return () => { live = false; clearTimeout(timer) }
  }, [id])

  if (!status) return (
    <ShopShell narrow>
      {failed ? (
        <div className="rounded-2xl border border-line bg-card px-6 py-14 text-center">
          <CircleX className="mx-auto size-8 text-muted" />
          <h1 className="mt-3 font-display text-3xl">{t.notFound}</h1>
          <p className="mt-2 text-sm text-muted">{t.notFoundLead}</p>
          <p className="mt-4 font-mono text-xs text-muted">{id}</p>
        </div>
      ) : <p className="flex items-center justify-center gap-2 py-20 text-sm text-muted"><Loader2 className="size-4 animate-spin" />{t.loading}</p>}
    </ShopShell>
  )

  const firstName = record?.shipping.name.split(' ')[0] ?? ''
  const paid = status.checkoutStatus === 'Successful'
  const stage = status.status === 'Shipped' ? 2 : status.status === 'Processing' ? 1 : 0

  return (
    <ShopShell narrow>
      <Steps current={paid ? 3 : 2} />
      <div className="rounded-2xl border border-line bg-card p-6 sm:p-8">
        <p className="eyebrow">{t.order} {status.id}</p>
        {paid ? <>
          <span className="mt-4 flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Check className="size-6" /></span>
          <h1 className="mt-4 font-display text-4xl sm:text-5xl">{t.thanks(firstName)}</h1>
          <p className="mt-2 text-sm text-muted">{t.paidLead()}</p>
          <ol className="mt-8 grid grid-cols-3 gap-2">
            {[[t.paid, CreditCard], [t.production, Factory], [t.shipped, Truck]].map(([label, Icon], i) => {
              const I = Icon as typeof Truck
              return (
                <li key={label as string} className="flex flex-col items-center gap-2 text-center text-xs">
                  <span className={`flex size-10 items-center justify-center rounded-full ${i <= stage ? 'bg-ink text-paper' : 'border border-line bg-white text-muted'}`}><I className="size-4" /></span>
                  <span className={i <= stage ? 'font-semibold' : 'text-muted'}>{label as string}</span>
                  <span className={`h-1 w-full rounded-full ${i <= stage ? 'bg-ink' : 'bg-line'}`} />
                </li>
              )
            })}
          </ol>
          {status.trackingUrl && <a href={status.trackingUrl} target="_blank" rel="noreferrer" className="btn-ghost mt-6"><Package className="size-4" />{t.track}<ExternalLink className="size-3.5" /></a>}
        </> : status.checkoutStatus === 'Open' ? <>
          <span className="mt-4 flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-700"><Clock className="size-6" /></span>
          <h1 className="mt-4 font-display text-4xl">{t.open}</h1>
          <p className="mt-2 text-sm text-muted">{t.openLead}</p>
          {status.paymentUrl && <a href={status.paymentUrl} className="btn-ink mt-6"><CreditCard className="size-4" />{t.continuePay}</a>}
        </> : <>
          <span className="mt-4 flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-700"><CircleX className="size-6" /></span>
          <h1 className="mt-4 font-display text-4xl">{t.cancelled}</h1>
          <p className="mt-2 text-sm text-muted">{t.cancelledLead}</p>
          <a href="#/cart" className="btn-ink mt-6"><ShoppingBag className="size-4" />{t.backCart}</a>
        </>}
      </div>

      {record && <OrderDetails order={record} />}

      {paid && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a href="#/" className="btn-ink">{t.another}<ArrowRight className="size-4" /></a>
          <a href="#/orders" className="btn-ghost">{t.allOrders}</a>
        </div>
      )}
    </ShopShell>
  )
}

function OrderDetails({ order }: { order: PlacedOrder }) {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const a = order.shipping
  return (
    <div className="mt-6 grid gap-6 rounded-2xl border border-line bg-card p-6 sm:grid-cols-[1fr_14rem] sm:p-8">
      <div>
        <h2 className="eyebrow">{t.items}</h2>
        <ul className="mt-3 space-y-4">
          {order.items.map((i, n) => (
            <li key={n} className="flex gap-3 text-sm">
              <CartThumb item={i} className="w-14" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{posterType(i.posterId)?.name[lang]}{i.quantity > 1 && <span className="text-muted"> × {i.quantity}</span>}</span>
                {i.label && <span className="block truncate text-xs text-muted">{i.label}</span>}
                <span className="block truncate text-xs text-muted">{productLine(lang, i.product)} · {sizeLabel(i.size)}</span>
              </span>
              <span className="shrink-0 tabular-nums">{formatPrice(i.unitPrice * i.quantity, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted">{t.subtotal}</dt><dd className="tabular-nums">{formatPrice(order.subtotal, locale)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">{t.shipping}</dt><dd className="tabular-nums">{formatPrice(order.shippingCost, locale)}</dd></div>
          <div className="flex justify-between font-semibold"><dt>{t.total}</dt><dd className="tabular-nums">{formatPrice(order.total, locale)}</dd></div>
        </dl>
      </div>
      <div className="text-sm">
        <h2 className="eyebrow">{t.shipTo}</h2>
        <address className="mt-3 not-italic leading-relaxed">
          {a.name}<br />{a.line1}<br />{a.line2 && <>{a.line2}<br /></>}{a.postCode} {a.city}{a.state ? `, ${a.state}` : ''}<br />{countryName(a.country, locale)}
        </address>
      </div>
    </div>
  )
}

/** #/orders: the orders placed from this browser. */
export function OrdersPage() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const orders = useOrders()
  return (
    <ShopShell narrow>
      <h1 className="font-display text-4xl sm:text-5xl">{t.ordersTitle}</h1>
      <p className="mt-1 text-sm text-muted">{t.ordersLead}</p>
      {orders.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-6 py-14 text-center">
          <p className="text-muted">{t.noOrders}</p>
          <a href="#/" className="btn-ink mt-5">{t.browse}<ArrowRight className="size-4" /></a>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-2xl border border-line bg-card">
          {orders.map((o) => (
            <li key={o.id}>
              <a href={`#/order/${o.id}`} className="flex items-center gap-4 p-4 hover:bg-black/[0.02] sm:p-5">
                <span className="flex -space-x-6">{o.items.slice(0, 3).map((i, n) => <CartThumb key={n} item={i} className="w-12" />)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-xs text-muted">{o.id}</span>
                  <span className="block truncate text-sm font-medium">{o.items.map((i) => posterType(i.posterId)?.name[lang]).join(', ')}</span>
                  <span className="block text-xs text-muted">{new Date(o.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })} · {statusLabel(t.st, o.lastStatus)}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(o.total, locale)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </ShopShell>
  )
}

/** #/pay/<id>: the mock backend's stand-in for Print API's payment page. */
export function MockPaymentPage({ id }: { id: string }) {
  const t = useT(STR)
  const { locale } = useLang()
  const record = getOrderRecord(id)
  const settle = (paid: boolean) => {
    const back = mockSettlePayment(id, paid)
    if (back) window.location.assign(back)
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#eef1f5] p-5">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{t.payTitle}</p>
        {record ? <>
          <p className="mt-3 text-sm text-slate-500">{BRAND.name} · {id}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums text-slate-900">{formatPrice(record.total, locale)}</p>
          <p className="mt-4 text-xs text-slate-500">{t.payLead}</p>
          <div className="mt-6 grid gap-2">
            <button type="button" onClick={() => settle(true)} className="rounded-lg bg-[#cc0066] px-4 py-3 text-sm font-semibold text-white hover:bg-[#b0005a]">iDEAL · {t.payYes}</button>
            <button type="button" onClick={() => settle(false)} className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50">{t.payNo}</button>
          </div>
        </> : <p className="mt-3 text-sm text-slate-600">{t.payMissing}</p>}
      </div>
    </div>
  )
}
