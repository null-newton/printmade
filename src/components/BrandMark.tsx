import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Heart, Map as MapIcon, Sparkles } from 'lucide-react'
import { BRAND } from '../lib/brand'
import { useLang } from '../i18n/LanguageContext'
import { COLLECTIONS, POSTER_TYPES, type CollectionId } from '../posters/registry'

const ICONS: Record<CollectionId, typeof MapIcon> = { sky: Sparkles, map: MapIcon, personal: Heart }

/**
 * Logo + name, followed by one switcher per collection of poster types. Hovering
 * (or tapping) a collection opens its posters; the collection holding the current
 * poster shows that poster's name.
 */
export function BrandMark({ current }: { current: string }) {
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

  return (
    <div ref={root} className="flex min-w-0 items-center gap-3">
      <a href={`#/${POSTER_TYPES[0].id}`} className="flex shrink-0 items-center gap-3">
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="hidden font-display text-[1.7rem] font-medium leading-none tracking-tight xl:inline">{BRAND.name}</span>
      </a>
      <nav className="flex min-w-0 items-center gap-1 rounded-full border border-line bg-white p-1 sm:ml-1">
        {COLLECTIONS.map((c) => {
          const Icon = ICONS[c.id]
          const here = active?.collection === c.id
          const items = POSTER_TYPES.filter((p) => p.collection === c.id)
          return (
            <div key={c.id} className="relative" onMouseEnter={() => show(c.id)} onMouseLeave={hide}>
              <button type="button" aria-haspopup="menu" aria-expanded={open === c.id} onClick={() => (open === c.id ? setOpen(null) : show(c.id))}
                onFocus={() => show(c.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${here ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                <Icon className="size-3.5 shrink-0" />
                <span className={here ? 'hidden sm:inline' : 'hidden md:inline'}>{c.name[lang]}</span>
                {here && active && <span className="max-w-[9rem] truncate font-medium opacity-75"><span className="hidden sm:inline">· </span>{active.name[lang]}</span>}
                <ChevronDown className={`size-3 shrink-0 transition ${open === c.id ? 'rotate-180' : ''}`} />
              </button>
              {open === c.id && (
                // pt bridges the gap so the pointer can travel from the button into the panel
                <div className="absolute left-0 top-full z-50 pt-2">
                  <div role="menu" className="w-72 rounded-2xl border border-line bg-card p-1.5 shadow-2xl">
                    <p className="eyebrow px-3 pb-1 pt-2">{c.name[lang]}</p>
                    {items.map((p) => (
                      <a key={p.id} role="menuitem" href={`#/${p.id}`} onClick={() => setOpen(null)} aria-current={p.id === current ? 'page' : undefined}
                        className={`block rounded-xl px-3 py-2 transition ${p.id === current ? 'bg-ink text-paper' : 'hover:bg-paper'}`}>
                        <span className="block text-sm font-semibold">{p.name[lang]}</span>
                        <span className={`block text-xs ${p.id === current ? 'text-paper/75' : 'text-muted'}`}>{p.description[lang]}</span>
                      </a>
                    ))}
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
