import { ArrowRight, Loader2, Pencil, ShieldCheck, ShoppingBag, Trash2, Truck } from 'lucide-react'
import { useLang, useT } from '../i18n/LanguageContext'
import { posterType } from '../posters/registry'
import { MOCKUP_STYLE } from '../posters/print'
import { itemCount, lineTotal, removeFromCart, setQuantity, subtotal, useCart, type CartItem } from './cart'
import { COUNTRIES, countryName, formatPrice, productLine, sizeLabel, unitPrice } from './catalog'
import { shipCountry, useShippingQuote } from './quote'
import { QuantityStepper, ShopShell, Steps } from './ui'

const STR = {
  en: {
    title: 'Your cart', empty: 'Your cart is empty', emptyLead: 'Design a product, then choose “Order print” to add it here.', browse: 'Browse products',
    edit: 'Edit design', remove: 'Remove', summary: 'Summary', subtotal: 'Subtotal', shipping: 'Shipping', shipTo: 'Ship to', total: 'Total',
    checkout: 'Checkout', vat: 'Prices include VAT.', perks: ['Printed on demand, usually ships in 3–5 working days', 'Secure payment with iDEAL, card or Bancontact'],
    orders: 'Your orders', prints: (n: number) => `${n} ${n === 1 ? 'print' : 'prints'}`,
  },
  nl: {
    title: 'Je winkelmand', empty: 'Je winkelmand is leeg', emptyLead: 'Ontwerp een product en kies “Print bestellen” om het hier toe te voegen.', browse: 'Producten bekijken',
    edit: 'Ontwerp aanpassen', remove: 'Verwijderen', summary: 'Overzicht', subtotal: 'Subtotaal', shipping: 'Verzending', shipTo: 'Verzenden naar', total: 'Totaal',
    checkout: 'Afrekenen', vat: 'Prijzen inclusief btw.', perks: ['Op aanvraag gedrukt, meestal verzonden binnen 3–5 werkdagen', 'Veilig betalen met iDEAL, kaart of Bancontact'],
    orders: 'Je bestellingen', prints: (n: number) => `${n} ${n === 1 ? 'print' : 'prints'}`,
  },
}

export function CartThumb({ item, className = 'w-20 sm:w-24' }: { item: Pick<CartItem, 'thumb' | 'product' | 'frame'>; className?: string }) {
  return (
    <span className={`poster-shadow block shrink-0 self-start ${className}`} style={item.product === 'framed' ? MOCKUP_STYLE[item.frame ?? 'black'] : undefined}>
      <img src={item.thumb} alt="" className="block w-full" />
    </span>
  )
}

export function CartPage() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const items = useCart()
  const country = shipCountry.use()
  const shipping = useShippingQuote(items, country)
  const sub = subtotal(items)

  if (items.length === 0) return (
    <ShopShell narrow>
      <div className="rounded-2xl border border-line bg-card px-6 py-16 text-center">
        <ShoppingBag className="mx-auto size-8 text-brass" />
        <h1 className="mt-4 font-display text-4xl">{t.empty}</h1>
        <p className="mt-2 text-sm text-muted">{t.emptyLead}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a href="#/" className="btn-ink">{t.browse}<ArrowRight className="size-4" /></a>
          <a href="#/orders" className="btn-ghost">{t.orders}</a>
        </div>
      </div>
    </ShopShell>
  )

  return (
    <ShopShell>
      <Steps current={0} />
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="font-display text-4xl sm:text-5xl">{t.title}</h1>
        <span className="text-sm text-muted">{t.prints(itemCount(items))}</span>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
          {items.map((i) => {
            const type = posterType(i.posterId)
            return (
              <li key={i.id} className="flex gap-4 p-4 sm:gap-6 sm:p-6">
                <CartThumb item={i} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-2xl leading-tight">{type?.name[lang] ?? i.posterId}</p>
                      {i.label && <p className="truncate text-sm text-muted">{i.label}</p>}
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums">{formatPrice(lineTotal(i), locale)}</p>
                  </div>
                  <p className="mt-2 text-xs text-muted">{productLine(lang, i.product, i.frame)} · {sizeLabel(i.size)}</p>
                  <p className="text-xs text-muted">{formatPrice(unitPrice(i.product, i.size), locale)}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-3">
                    <QuantityStepper small value={i.quantity} onChange={(q) => setQuantity(i.id, q)} />
                    <a href={`#/${i.posterId}`} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"><Pencil className="size-3" />{t.edit}</a>
                    <button type="button" onClick={() => removeFromCart(i.id)} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-rose-700"><Trash2 className="size-3" />{t.remove}</button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <aside className="rounded-2xl border border-line bg-card p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl leading-none">{t.summary}</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{t.subtotal}</dt><dd className="tabular-nums">{formatPrice(sub, locale)}</dd></div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">{t.shipping}</dt>
              <dd className="tabular-nums">{shipping === null ? <Loader2 className="size-3.5 animate-spin text-muted" /> : formatPrice(shipping, locale)}</dd>
            </div>
            <label className="flex items-center justify-between gap-3 text-xs text-muted">
              {t.shipTo}
              <select value={country} onChange={(e) => shipCountry.set(e.target.value)} className="field max-w-[11rem] py-1 text-xs">
                {COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c, locale)}</option>)}
              </select>
            </label>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
            <span className="font-semibold">{t.total}</span>
            <span className="font-display text-3xl tabular-nums">{shipping === null ? '—' : formatPrice(sub + shipping, locale)}</span>
          </div>
          <p className="mt-1 text-right text-[11px] text-muted">{t.vat}</p>
          <a href="#/checkout" className="btn-ink mt-5 w-full">{t.checkout}<ArrowRight className="size-4" /></a>
          <ul className="mt-5 space-y-2 text-xs text-muted">
            <li className="flex gap-2"><Truck className="mt-0.5 size-3.5 shrink-0 text-brass" />{t.perks[0]}</li>
            <li className="flex gap-2"><ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brass" />{t.perks[1]}</li>
          </ul>
        </aside>
      </div>
    </ShopShell>
  )
}
