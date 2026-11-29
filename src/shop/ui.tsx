import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Frame, Loader2, Minus, Plus, ShoppingBag, Truck } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../auth/AccountUI'
import { useAuth } from '../auth/auth-context'
import { BrandMark } from '../components/BrandMark'
import { Field, Segmented } from '../components/controls'
import { useMockup } from '../hooks/useMockup'
import { useLang, useT } from '../i18n/LanguageContext'
import { BRAND } from '../lib/brand'
import { MOCKUP_STYLE, PAPERS } from '../posters/print'
import { renderPrintPdf } from '../posters/shared/vectorPdf'
import { shopApi } from './api'
import { addToCart, itemCount, MAX_QUANTITY, useCart } from './cart'
import { FRAMES, PRINT_SIZES, PRODUCTS, formatPrice, isPrintSize, sizeLabel, unitPrice, type FrameColor, type ProductKind } from './catalog'

const STR = {
  en: {
    cart: 'Cart', order: 'Order print', title: 'Order a print', lead: 'Printed on demand and shipped to your door, usually within 3–5 working days.',
    product: 'Print', frame: 'Frame', size: 'Size', quantity: 'Quantity', notPrintable: 'This size can’t be printed. Pick one of the sizes below; your design is redrawn to fit.',
    add: 'Add to cart', preparing: 'Preparing…', added: 'Added to your cart', viewCart: 'View cart', keep: 'Keep designing', failed: 'The print file could not be prepared. Try again.',
    shipping: 'Plus shipping',
  },
  nl: {
    cart: 'Winkelmand', order: 'Print bestellen', title: 'Een print bestellen', lead: 'Op aanvraag gedrukt en bij je thuisbezorgd, meestal binnen 3–5 werkdagen.',
    product: 'Print', frame: 'Lijst', size: 'Formaat', quantity: 'Aantal', notPrintable: 'Dit formaat kunnen we niet drukken. Kies hieronder een formaat; je ontwerp wordt opnieuw getekend.',
    add: 'In winkelmand', preparing: 'Bezig…', added: 'Toegevoegd aan je winkelmand', viewCart: 'Naar winkelmand', keep: 'Verder ontwerpen', failed: 'Het printbestand kon niet gemaakt worden. Probeer opnieuw.',
    shipping: 'Excl. verzending',
  },
}

/** Header link to the cart, with the number of prints in it. */
export function CartButton({ hideOnPhone }: { hideOnPhone?: boolean }) {
  const t = useT(STR)
  const items = useCart()
  const n = itemCount(items)
  return (
    <a href="#/cart" aria-label={`${t.cart} (${n})`} title={t.cart}
      className={`relative size-9 shrink-0 items-center justify-center ${hideOnPhone ? 'hidden sm:flex' : 'flex'} rounded-full border border-line bg-white text-ink hover:border-ink/40 sm:size-10`}>
      <ShoppingBag className="size-4" />
      {n > 0 && <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-bold tabular-nums text-white">{n}</span>}
    </a>
  )
}

/** Quantity stepper, 1 … MAX_QUANTITY. */
export function QuantityStepper({ value, onChange, small }: { value: number; onChange: (v: number) => void; small?: boolean }) {
  const b = small ? 'size-7' : 'size-9'
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-white">
      <button type="button" aria-label="−" disabled={value <= 1} onClick={() => onChange(value - 1)} className={`${b} flex items-center justify-center rounded-full text-muted hover:text-ink disabled:opacity-30`}><Minus className="size-3.5" /></button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" aria-label="+" disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)} className={`${b} flex items-center justify-center rounded-full text-muted hover:text-ink disabled:opacity-30`}><Plus className="size-3.5" /></button>
    </div>
  )
}

/** A frame color swatch, drawn like the studio's preview frames. */
export function FrameSwatch({ color, active, onClick, title }: { color: FrameColor; active: boolean; onClick: () => void; title: string }) {
  return (
    <button type="button" onClick={onClick} title={title} aria-label={title} aria-pressed={active}
      className={`flex flex-col items-center gap-1 text-[11px] ${active ? 'font-semibold text-ink' : 'text-muted hover:text-ink'}`}>
      <span className={`block size-9 rounded-full transition ${active ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : 'ring-1 ring-black/15'}`} style={MOCKUP_STYLE[color]} />
      {title}
    </button>
  )
}

/**
 * The studio's "Order print" button and panel: choose bare or framed, frame
 * colour, size and quantity; adding renders the print-ready PDF, uploads it and
 * puts the design in the cart.
 */
export function OrderPrint({ posterId, label, paper, setPaper, draw, ready, design, pdfTitle }: {
  posterId: string
  /** the design's own title, e.g. the place or name */
  label: string
  paper: string
  setPaper: (p: string) => void
  /** draws the poster without watermark; null while it can't be drawn */
  draw: ((c: HTMLCanvasElement, w: number, h: number) => void) | null
  ready: boolean
  /** the design's settings, saved with the cart line */
  design: Record<string, unknown>
  pdfTitle: string
}) {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const [, setMockup] = useMockup()
  const [open, setOpen] = useState(false)
  const [product, setProduct] = useState<ProductKind>('poster')
  const [frame, setFrame] = useState<FrameColor>('black')
  const [quantity, setQty] = useState(1)
  const [state, setState] = useState<'idle' | 'busy' | 'added' | 'failed'>('idle')
  const inCart = itemCount(useCart())
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const printable = isPrintSize(paper)
  const price = printable ? unitPrice(product, paper) : 0

  const pickProduct = (p: ProductKind) => { setProduct(p); setState('idle'); setMockup(p === 'framed' ? frame : 'none') }
  const pickFrame = (f: FrameColor) => { setFrame(f); setState('idle'); setMockup(f) }

  const add = async () => {
    if (!draw || !ready || !isPrintSize(paper)) return
    setState('busy')
    try {
      await new Promise((r) => setTimeout(r, 30))
      const p = PAPERS[paper]
      const c = document.createElement('canvas')
      draw(c, 240, (240 * p.h) / p.w)
      const thumb = c.toDataURL('image/jpeg', 0.78)
      const pdf = await renderPrintPdf({ draw, paper: p, dpi: 300, title: pdfTitle })
      const printFile = await shopApi.uploadPrintFile(pdf, `${BRAND.slug}-${posterId}-${paper}.pdf`)
      addToCart({ posterId, label, thumb, size: paper, product, frame: product === 'framed' ? frame : undefined, quantity, printFile, design: Object.fromEntries(Object.entries(design).filter(([k]) => k !== 'presets' && k !== 'mockup')) })
      setState('added')
      setQty(1)
    } catch (e) {
      console.error('Could not add the print to the cart', e)
      setState('failed')
    }
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => { setOpen(!open); if (state !== 'busy') setState('idle') }} disabled={!draw || !ready} className="btn-ink relative px-3.5 lg:px-5">
        <Frame className="size-4" /><span className="hidden lg:inline">{t.order}</span>
        {/* phones have no cart button in the studio header: show the count here */}
        {inCart > 0 && <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-bold tabular-nums text-white sm:hidden">{inCart}</span>}
      </button>
      {open && (
        // never taller than the window: the options scroll, price and button stay in view
        <div className="absolute right-0 top-12 z-40 flex max-h-[calc(100dvh-4.5rem)] w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
          {state === 'added' ? (
            <div className="p-5 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Check className="size-6" /></span>
              <h2 className="mt-3 font-display text-2xl leading-none">{t.added}</h2>
              <div className="mt-5 grid gap-2">
                <a href="#/cart" className="btn-ink w-full"><ShoppingBag className="size-4" />{t.viewCart}</a>
                <button type="button" onClick={() => { setOpen(false); setState('idle') }} className="btn-ghost w-full">{t.keep}</button>
              </div>
            </div>
          ) : <>
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 pb-4 pt-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-2xl leading-none">{t.title}</h2>
                  {inCart > 0 && <a href="#/cart" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brass hover:text-ink sm:hidden"><ShoppingBag className="size-3.5" />{t.cart} ({inCart})</a>}
                </div>
                <p className="mt-1.5 text-xs text-muted">{t.lead}</p>
              </div>
              <Field label={t.product} hint={PRODUCTS[product].detail[lang]}>
                <Segmented value={product} onChange={pickProduct} options={(Object.keys(PRODUCTS) as ProductKind[]).map((k) => [k, PRODUCTS[k].name[lang]])} />
              </Field>
              {product === 'framed' && (
                <Field label={t.frame}>
                  <div className="flex gap-4">
                    {(Object.keys(FRAMES) as FrameColor[]).map((f) => <FrameSwatch key={f} color={f} active={frame === f} onClick={() => pickFrame(f)} title={FRAMES[f][lang]} />)}
                  </div>
                </Field>
              )}
              {!printable && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{t.notPrintable}</p>}
              <div className="flex items-end gap-3">
                <label className="block min-w-0 flex-1">
                  <span className="eyebrow">{t.size}</span>
                  <select value={printable ? paper : ''} onChange={(e) => { setPaper(e.target.value); setState('idle') }} className="field mt-1.5">
                    {!printable && <option value="" disabled>{sizeLabel(paper)}</option>}
                    {PRINT_SIZES.map((s) => <option key={s} value={s}>{sizeLabel(s)} · {formatPrice(unitPrice(product, s), locale)}</option>)}
                  </select>
                </label>
                <div className="shrink-0">
                  <span className="eyebrow block">{t.quantity}</span>
                  <div className="mt-1.5 flex h-[38px] items-center"><QuantityStepper small value={quantity} onChange={setQty} /></div>
                </div>
              </div>
            </div>
            <div className="shrink-0 border-t border-line bg-card px-5 py-4">
              {state === 'failed' && <p className="mb-2 text-xs text-rose-700">{t.failed}</p>}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-2xl leading-none tabular-nums">{printable ? formatPrice(price * quantity, locale) : '—'}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] leading-tight text-muted"><Truck className="size-3 shrink-0" />{t.shipping}</p>
                </div>
                <button type="button" onClick={() => void add()} disabled={!printable || state === 'busy' || !draw || !ready} className="btn-ink shrink-0 px-4">
                  {state === 'busy' ? <><Loader2 className="size-4 animate-spin" />{t.preparing}</> : <><ShoppingBag className="size-4" />{t.add}</>}
                </button>
              </div>
            </div>
          </>}
        </div>
      )}
    </div>
  )
}

/** Top bar and frame for the shop pages (cart, checkout, order status). */
export function ShopShell({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  const auth = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
        <BrandMark />
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <LanguageSwitch />
          <AccountMenu onLogin={() => setAuthOpen(true)} />
          <CartButton />
        </div>
      </header>
      <main className="stage-wall flex-1">
        <div className={`mx-auto px-5 py-8 sm:px-8 sm:py-12 ${narrow ? 'max-w-2xl' : 'max-w-6xl'}`}>{children}</div>
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-6 sm:px-8">
        <span className="text-xs text-muted">© {new Date().getFullYear()} {BRAND.name}</span>
        <LegalLinks />
      </footer>
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} />}
      {auth.needsTerms && <TermsDialog />}
    </div>
  )
}

/** Checkout progress: Cart → Details → Payment → Done. */
export function Steps({ current }: { current: 0 | 1 | 2 | 3 }) {
  const { lang } = useLang()
  const names = lang === 'nl' ? ['Winkelmand', 'Gegevens', 'Betalen', 'Klaar'] : ['Cart', 'Details', 'Payment', 'Done']
  return (
    <ol className="mb-8 flex items-center gap-2 text-xs font-medium sm:gap-3">
      {names.map((n, i) => (
        <li key={n} className="flex items-center gap-2 sm:gap-3">
          <span className={`flex items-center gap-1.5 ${i === current ? 'text-ink' : i < current ? 'text-brass' : 'text-muted'}`}>
            <span className={`flex size-5 items-center justify-center rounded-full text-[10px] ${i === current ? 'bg-ink text-paper' : i < current ? 'bg-brass text-white' : 'border border-line bg-white'}`}>{i < current ? <Check className="size-3" /> : i + 1}</span>
            <span className={i === current ? '' : 'hidden sm:inline'}>{n}</span>
          </span>
          {i < names.length - 1 && <span className="h-px w-5 bg-line sm:w-10" />}
        </li>
      ))}
    </ol>
  )
}
