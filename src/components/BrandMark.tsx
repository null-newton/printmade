import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronDown, Heart, Map as MapIcon, Sparkles, Type } from 'lucide-react'
import { BRAND } from '../lib/brand'
import { useLang } from '../i18n/LanguageContext'
import { COLLECTIONS, POSTER_TYPES, type CollectionId } from '../posters/registry'

const ALL = { en: (n: string) => `All of ${n}`, nl: (n: string) => `Alles uit ${n}` }

const ICONS: Record<CollectionId, typeof MapIcon> = { sky: Sparkles, map: MapIcon, personal: Heart, type: Type }

/**
 * Logo + name, followed by one switcher per collection of poster types. Hovering
 * (or tapping) a collection opens its posters and gives it the dark pill; otherwise
 * the pill marks the collection of the current poster.
 */
export function BrandMark({ current, collection }: { current?: string; collection?: CollectionId }) {
  const { lang } = useLang()
  const [open, setOpen] = useState<CollectionId | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const show = (id: CollectionId) => { if (closeTimer.current) clearTimeout(closeTimer.current); setOpen(id) }
  const hide = () => { closeTimer.current = setTimeout(() => setOpen(null), 160) }

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const active = POSTER_TYPES.find((p) => p.id === current)
  const here = collection ?? active?.collection
  // a poster studio's header also carries the order, cart and download buttons: open the labels later there
  const names = current ? 'lg' : 'md', chevrons = current ? 'lg' : 'sm'

  return (
    <div ref={root} className="flex min-w-0 items-center gap-2 sm:gap-3">
      <a href="#/" aria-label={BRAND.name} className="flex shrink-0 items-center gap-3">
        {/* the seal alone on narrow headers, the full lockup when there is room */}
        <img src="/favicon.svg" alt="" className="size-11 xl:hidden" />
        <img src="/brand/classic/printmade-lockup.svg" alt="" className="hidden h-13 w-auto xl:block" />
      </a>
      <nav className="flex min-w-0 items-center gap-0.5 rounded-full border border-line bg-white p-1 sm:ml-1 sm:gap-1">
        {COLLECTIONS.map((c) => {
          const Icon = ICONS[c.id]
          // the open (hovered) collection takes the dark pill, as if you were on one of its pages;
          // with nothing open it goes back to the collection you're in
          const lit = (open ?? here) === c.id
          const items = POSTER_TYPES.filter((p) => p.collection === c.id)
          return (
            <div key={c.id} className={lit ? 'relative min-w-0' : 'relative shrink-0'} onPointerEnter={(e) => e.pointerType === 'mouse' && show(c.id)} onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}>
              {/* the tab itself goes to the collection's page; hovering (mouse) or focusing it shows the quick menu */}
              <a href={`#/collection/${c.id}`} aria-haspopup="menu" aria-expanded={open === c.id} aria-current={collection === c.id ? 'page' : undefined}
                onClick={() => setOpen(null)} onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(c.id)}
                className={`flex min-w-0 max-w-full items-center rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors duration-300 sm:px-3 ${lit ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                <Icon className="size-3.5 shrink-0" />
                {/* labels slide open and shut (grid 0fr ↔ 1fr) */}
                <Reveal show={lit ? 'always' : names}><span className="pl-1.5">{c.name[lang]}</span></Reveal>
                <Reveal show={lit ? 'always' : chevrons}>
                  <ChevronDown className={`ml-1.5 size-3 transition-transform duration-300 ${open === c.id ? 'rotate-180' : ''}`} />
                </Reveal>
              </a>
              {open === c.id && (
                // pt bridges the gap so the pointer can travel from the button into the panel
                // on phones the panel spans the screen under the header instead of hanging off its button
                <div className="fixed inset-x-3 top-14 z-50 pt-2 sm:absolute sm:inset-x-auto sm:left-0 sm:top-full">
                  <div role="menu" className="max-h-[calc(100dvh-6rem)] w-full overflow-y-auto rounded-2xl sm:w-72 border border-line bg-card p-1.5 shadow-2xl">
                    <p className="eyebrow px-3 pb-1 pt-2">{c.name[lang]}</p>
                    {items.map((p) => (
                      <a key={p.id} role="menuitem" href={`#/${p.id}`} onClick={() => setOpen(null)} aria-current={p.id === current ? 'page' : undefined}
                        className={`block rounded-xl px-3 py-2 transition ${p.id === current ? 'bg-ink text-paper' : 'hover:bg-paper'}`}>
                        <span className="block text-sm font-semibold">{p.name[lang]}</span>
                        <span className={`block text-xs ${p.id === current ? 'text-paper/75' : 'text-muted'}`}>{p.description[lang]}</span>
                      </a>
                    ))}
                    <a href={`#/collection/${c.id}`} onClick={() => setOpen(null)} className="mt-1 flex items-center justify-between rounded-xl border-t border-line px-3 py-2.5 text-xs font-semibold hover:bg-paper">
                      {ALL[lang](c.name[lang])}<ArrowRight className="size-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </nav>
    </div>
  )
}

const REVEAL = {
  always: 'grid-cols-[minmax(0,1fr)]',
  never: 'grid-cols-[minmax(0,0fr)]',
  sm: 'grid-cols-[minmax(0,0fr)] sm:grid-cols-[minmax(0,1fr)]',
  md: 'grid-cols-[minmax(0,0fr)] md:grid-cols-[minmax(0,1fr)]',
  lg: 'grid-cols-[minmax(0,0fr)] lg:grid-cols-[minmax(0,1fr)]',
}

/** Content that collapses to zero width and slides back open, from the given breakpoint up. */
function Reveal({ show, className = '', children }: { show: keyof typeof REVEAL; className?: string; children: ReactNode }) {
  return (
    <span className={`grid min-w-0 transition-[grid-template-columns,opacity] duration-300 ease-out ${REVEAL[show]} ${className}`}>
      <span className="min-w-0 overflow-hidden whitespace-nowrap">{children}</span>
    </span>
  )
}
