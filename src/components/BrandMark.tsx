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
    <div ref={root} className="flex min-w-0 items-center gap-2 sm:gap-3">
      <a href={`#/${POSTER_TYPES[0].id}`} className="hidden shrink-0 items-center gap-3 sm:flex">
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="hidden font-display text-[1.7rem] font-medium leading-none tracking-tight xl:inline">{BRAND.name}</span>
      </a>
      <nav className="flex min-w-0 items-center gap-0.5 rounded-full border border-line bg-white p-1 sm:ml-1 sm:gap-1">
        {COLLECTIONS.map((c) => {
          const Icon = ICONS[c.id]
          const here = active?.collection === c.id
          const items = POSTER_TYPES.filter((p) => p.collection === c.id)
          return (
            <div key={c.id} className={here ? 'relative min-w-0' : 'relative shrink-0'} onPointerEnter={(e) => e.pointerType === 'mouse' && show(c.id)} onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}>
              <button type="button" aria-haspopup="menu" aria-expanded={open === c.id} onClick={() => (open === c.id ? setOpen(null) : show(c.id))}
                onFocus={() => show(c.id)}
                className={`flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs sm:px-3 font-semibold transition ${here ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
                <Icon className={`size-3.5 shrink-0 ${here ? 'hidden sm:block' : ''}`} />
                <span className={here ? 'hidden sm:inline' : 'hidden md:inline'}>{c.name[lang]}</span>
                {here && active && <span className="min-w-0 truncate font-medium opacity-75 sm:max-w-[9rem]"><span className="hidden sm:inline">· </span>{active.name[lang]}</span>}
                <ChevronDown className={`size-3 shrink-0 transition ${here ? '' : 'hidden sm:block'} ${open === c.id ? 'rotate-180' : ''}`} />
              </button>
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
