import { useState, type ReactNode } from 'react'
import { ArrowLeft, Loader2, Lock } from 'lucide-react'
import { useAuth } from '../auth/auth-context'
import { Switch } from '../components/controls'
import { useLang, useT } from '../i18n/LanguageContext'
import { posterType } from '../posters/registry'
import { SHOP_BACKEND, ShopError, shopApi, siteUrl, type Address } from './api'
import { lineTotal, subtotal, useCart } from './cart'
import { CartThumb } from './CartPage'
import { COUNTRIES, countryName, formatPrice, needsState, printApiItem, productLine, sizeLabel, unitPrice } from './catalog'
import { recordOrder } from './orders'
import { shipCountry, useShippingQuote } from './quote'
import { localStore } from './store'
import { ShippingAmount, ShopShell, Steps } from './ui'

const STR = {
  en: {
    title: 'Checkout', back: 'Back to cart', contact: 'Contact', email: 'Email', emailHint: 'So we can reach you about your order.',
    shipping: 'Shipping address', billing: 'Billing address', sameBilling: 'Billing address is the same as shipping',
    name: 'Full name', line1: 'Street and number', line2: 'Apartment, suite (optional)', postCode: 'Postal code', city: 'City', country: 'Country', state: 'State',
    remember: 'Remember these details in this browser',
    terms: (a: ReactNode, b: ReactNode) => <>I agree to the {a} and have read the {b}.</>, termsLink: 'terms', privacyLink: 'privacy policy',
    summary: 'Your order', subtotal: 'Subtotal', ship: 'Shipping', total: 'Total', vat: 'Including VAT',
    pay: 'Continue to payment', paying: 'Creating your order…', secure: 'You’ll pay on our payment partner’s secure page (iDEAL, card, Bancontact).',
    empty: 'Your cart is empty.', required: 'Please fill in the highlighted fields.', badEmail: 'Enter a valid email address.', badPostCode: 'Enter a valid postal code.',
    agree: 'Please accept the terms to continue.', failed: 'Your order could not be created. Nothing was charged; please try again.',
    pricesChanged: 'Our prices have just changed, so we stopped this order. Nothing was charged; please contact us or try again later.',
    fileMissing: (name: string) => `The print file for “${name}” has expired. Open it from your cart with “Edit design”, add it to the cart again and remove the old one. Nothing was charged.`,
    mock: 'Test mode: no real order or payment is made.',
  },
  nl: {
    title: 'Afrekenen', back: 'Terug naar winkelmand', contact: 'Contact', email: 'E-mail', emailHint: 'Zodat we je kunnen bereiken over je bestelling.',
    shipping: 'Verzendadres', billing: 'Factuuradres', sameBilling: 'Factuuradres is hetzelfde als verzendadres',
    name: 'Volledige naam', line1: 'Straat en huisnummer', line2: 'Appartement, bus (optioneel)', postCode: 'Postcode', city: 'Plaats', country: 'Land', state: 'Staat',
    remember: 'Deze gegevens onthouden in deze browser',
    terms: (a: ReactNode, b: ReactNode) => <>Ik ga akkoord met de {a} en heb het {b} gelezen.</>, termsLink: 'voorwaarden', privacyLink: 'privacybeleid',
    summary: 'Je bestelling', subtotal: 'Subtotaal', ship: 'Verzending', total: 'Totaal', vat: 'Inclusief btw',
    pay: 'Verder naar betalen', paying: 'Je bestelling aanmaken…', secure: 'Je betaalt op de beveiligde pagina van onze betaalpartner (iDEAL, kaart, Bancontact).',
    empty: 'Je winkelmand is leeg.', required: 'Vul de gemarkeerde velden in.', badEmail: 'Vul een geldig e-mailadres in.', badPostCode: 'Vul een geldige postcode in.',
    agree: 'Ga akkoord met de voorwaarden om verder te gaan.', failed: 'Je bestelling kon niet aangemaakt worden. Er is niets afgeschreven; probeer het opnieuw.',
    pricesChanged: 'Onze prijzen zijn net gewijzigd, dus we hebben deze bestelling gestopt. Er is niets afgeschreven; neem contact met ons op of probeer het later opnieuw.',
    fileMissing: (name: string) => `Het printbestand van “${name}” is verlopen. Open het vanuit je winkelmand met “Ontwerp aanpassen”, voeg het opnieuw toe en verwijder het oude. Er is niets afgeschreven.`,
    mock: 'Testmodus: er wordt geen echte bestelling of betaling gedaan.',
  },
}

const EMPTY: Address = { name: '', line1: '', line2: '', postCode: '', city: '', country: 'NL', state: '' }
/** Details remembered between visits (only when the customer ticks "remember"). */
const saved = localStore<{ email: string; shipping: Address; billing: Address | null } | null>('checkout-details', null)

const POSTCODES: Record<string, RegExp> = {
  NL: /^\d{4}\s?[a-z]{2}$/i, BE: /^\d{4}$/, DE: /^\d{5}$/, LU: /^(L-?)?\d{4}$/i, FR: /^\d{5}$/, AT: /^\d{4}$/, US: /^\d{5}(-\d{4})?$/,
}
const validPostCode = (country: string, pc: string) => (POSTCODES[country] ?? /^[a-z0-9][a-z0-9 -]{1,9}$/i).test(pc.trim())
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
const clean = (a: Address): Address => ({
  name: a.name.trim(), line1: a.line1.trim(), ...(a.line2?.trim() ? { line2: a.line2.trim() } : {}),
  postCode: a.postCode.trim().toUpperCase(), city: a.city.trim(), country: a.country, ...(needsState(a.country) ? { state: a.state?.trim().toUpperCase() } : {}),
})

type Errors = Partial<Record<string, string>>

function AddressFields({ prefix, value, onChange, errors, onCountry }: { prefix: string; value: Address; onChange: (a: Address) => void; errors: Errors; onCountry?: (c: string) => void }) {
  const t = useT(STR)
  const { locale } = useLang()
  const set = (k: keyof Address, v: string) => onChange({ ...value, [k]: v })
  const input = (k: keyof Address, label: string, auto: string, cls = '') => (
    <label className={`block ${cls}`}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <input value={value[k] ?? ''} onChange={(e) => set(k, e.target.value)} autoComplete={`${prefix} ${auto}`}
        aria-invalid={!!errors[`${prefix}.${k}`]} className={`field ${errors[`${prefix}.${k}`] ? 'border-rose-400 ring-4 ring-rose-100' : ''}`} />
      {errors[`${prefix}.${k}`] && errors[`${prefix}.${k}`] !== '!' && <span className="mt-1 block text-[11px] text-rose-700">{errors[`${prefix}.${k}`]}</span>}
    </label>
  )
  return (
    <div className="grid grid-cols-6 gap-3">
      {input('name', t.name, 'name', 'col-span-6')}
      {input('line1', t.line1, 'address-line1', 'col-span-6')}
      {input('line2', t.line2, 'address-line2', 'col-span-6')}
      {input('postCode', t.postCode, 'postal-code', 'col-span-2')}
      {input('city', t.city, 'address-level2', 'col-span-4')}
      <label className={`block ${needsState(value.country) ? 'col-span-4' : 'col-span-6'}`}>
        <span className="mb-1 block text-xs font-medium text-muted">{t.country}</span>
        <select value={value.country} onChange={(e) => { set('country', e.target.value); onCountry?.(e.target.value) }} autoComplete={`${prefix} country`} className="field">
          {COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c, locale)}</option>)}
        </select>
      </label>
      {needsState(value.country) && input('state', t.state, 'address-level1', 'col-span-2')}
    </div>
  )
}

export function CheckoutPage() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const auth = useAuth()
  const items = useCart()
  const country = shipCountry.use()
  const remembered = saved.get()

  const [email, setEmail] = useState(remembered?.email || auth.user?.email || '')
  const [shipping, setShipping] = useState<Address>({ ...EMPTY, ...remembered?.shipping, country })
  const [sameBilling, setSameBilling] = useState(!remembered?.billing)
  const [billing, setBilling] = useState<Address>(remembered?.billing ?? { ...EMPTY, country })
  const [remember, setRemember] = useState(!!remembered)
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const quote = useShippingQuote(items, shipping.country)
  const shippingCost = quote.shipping
  const sub = subtotal(items)
  const total = shippingCost === null ? null : sub + shippingCost

  const validate = (): Errors => {
    const e: Errors = {}
    if (!validEmail(email)) e.email = t.badEmail
    const check = (prefix: string, a: Address) => {
      for (const k of ['name', 'line1', 'postCode', 'city'] as const) if (!a[k].trim()) e[`${prefix}.${k}`] = '!'
      if (a.postCode.trim() && !validPostCode(a.country, a.postCode)) e[`${prefix}.postCode`] = t.badPostCode
      if (needsState(a.country) && !/^[a-z]{2}$/i.test(a.state?.trim() ?? '')) e[`${prefix}.state`] = '!'
    }
    check('shipping', shipping)
    if (!sameBilling) check('billing', billing)
    return e
  }

  const submit = async () => {
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) { setMessage(e.email && Object.keys(e).length === 1 ? t.badEmail : t.required); return }
    if (!agreed) { setMessage(t.agree); return }
    if (total === null) return
    setMessage(null)
    setBusy(true)
    const ship = clean(shipping), bill = sameBilling ? ship : clean(billing)
    saved.set(remember ? { email: email.trim(), shipping: ship, billing: sameBilling ? null : bill } : null)
    try {
      const { orderId, paymentUrl } = await shopApi.createOrder({
        email: email.trim(), shipping: ship, billing: bill, returnUrl: siteUrl('order/'), userId: auth.user?.id, expectedTotal: total,
        items: items.map((i) => ({ ...printApiItem(i.product, i.size), quantity: i.quantity, printFile: i.printFile })),
      })
      recordOrder({
        id: orderId, createdAt: new Date().toISOString(), email: email.trim(), shipping: ship,
        items: items.map((i) => ({ posterId: i.posterId, label: i.label, thumb: i.thumb, size: i.size, product: i.product, quantity: i.quantity, unitPrice: unitPrice(i.product, i.size) })),
        subtotal: sub, shippingCost: shippingCost ?? 0, total, cartItemIds: items.map((i) => i.id),
        lastStatus: { checkout: 'Open', status: 'Created' },
      })
      window.location.assign(paymentUrl)
    } catch (err) {
      console.error('createOrder failed', err)
      const missing = err instanceof ShopError && err.message === 'print-file-missing' ? items[Number(err.data.line)] : undefined
      setMessage(err instanceof ShopError && err.message === 'prices-changed' ? t.pricesChanged
        : missing ? t.fileMissing(missing.label || posterType(missing.posterId)?.name[lang] || sizeLabel(missing.size))
        : t.failed)
      setBusy(false)
    }
  }

  if (items.length === 0) return (
    <ShopShell narrow>
      <p className="rounded-2xl border border-line bg-card px-6 py-12 text-center text-muted">{t.empty} <a href="#/" className="font-medium text-ink underline">{lang === 'nl' ? 'Naar de producten' : 'Go to the products'}</a></p>
    </ShopShell>
  )

  return (
    <ShopShell>
      <Steps current={1} />
      <a href="#/cart" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" />{t.back}</a>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">{t.title}</h1>
      {SHOP_BACKEND === 'mock' && <p className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">{t.mock}</p>}

      <form noValidate onSubmit={(e) => { e.preventDefault(); void submit() }} className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
            <h2 className="font-display text-2xl leading-none">{t.contact}</h2>
            <label className="mt-4 block">
              <span className="mb-1 block text-xs font-medium text-muted">{t.email}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!errors.email}
                className={`field ${errors.email ? 'border-rose-400 ring-4 ring-rose-100' : ''}`} />
              <span className="mt-1 block text-[11px] text-muted">{t.emailHint}</span>
            </label>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
            <h2 className="mb-4 font-display text-2xl leading-none">{t.shipping}</h2>
            <AddressFields prefix="shipping" value={shipping} onChange={setShipping} errors={errors} onCountry={(c) => shipCountry.set(c)} />
            <div className="mt-5"><Switch checked={sameBilling} onChange={setSameBilling}>{t.sameBilling}</Switch></div>
          </section>

          {!sameBilling && (
            <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
              <h2 className="mb-4 font-display text-2xl leading-none">{t.billing}</h2>
              <AddressFields prefix="billing" value={billing} onChange={setBilling} errors={errors} />
            </section>
          )}

          <section className="space-y-3 rounded-2xl border border-line bg-card p-5 text-sm sm:p-6">
            <Switch checked={remember} onChange={setRemember}>{t.remember}</Switch>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
              <span>{t.terms(
                <a href="#/terms" target="_blank" rel="noreferrer" className="underline hover:text-brass">{t.termsLink}</a>,
                <a href="#/privacy" target="_blank" rel="noreferrer" className="underline hover:text-brass">{t.privacyLink}</a>,
              )}</span>
            </label>
          </section>
        </div>

        <aside className="rounded-2xl border border-line bg-card p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl leading-none">{t.summary}</h2>
          <ul className="mt-4 space-y-4">
            {items.map((i) => (
              <li key={i.id} className="flex gap-3 text-sm">
                <CartThumb item={i} className="w-14" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{posterType(i.posterId)?.name[lang]}{i.quantity > 1 && <span className="text-muted"> × {i.quantity}</span>}</span>
                  <span className="block truncate text-xs text-muted">{productLine(lang, i.product)} · {sizeLabel(i.size)}</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatPrice(lineTotal(i), locale)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">{t.subtotal}</dt><dd className="tabular-nums">{formatPrice(sub, locale)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">{t.ship} · {countryName(shipping.country, locale)}</dt><dd className="tabular-nums"><ShippingAmount quote={quote} /></dd></div>
          </dl>
          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
            <span className="font-semibold">{t.total}</span>
            <span className="font-display text-3xl tabular-nums">{total === null ? '—' : formatPrice(total, locale)}</span>
          </div>
          <p className="mt-1 text-right text-[11px] text-muted">{t.vat}</p>
          {message && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">{message}</p>}
          <button type="submit" disabled={busy || total === null} className="btn-ink mt-5 w-full">
            {busy ? <><Loader2 className="size-4 animate-spin" />{t.paying}</> : <><Lock className="size-4" />{t.pay}</>}
          </button>
          <p className="mt-3 text-center text-[11px] text-muted">{t.secure}</p>
        </aside>
      </form>
    </ShopShell>
  )
}
