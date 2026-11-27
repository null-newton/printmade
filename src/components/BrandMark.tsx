import { BRAND } from '../lib/brand'
import { useLang } from '../i18n/LanguageContext'
import { POSTER_TYPES } from '../posters/registry'

/** Logo + name, followed by a switcher between the poster types (the current one highlighted). */
export function BrandMark({ current }: { current: string }) {
  const { lang } = useLang()
  return (
    <div className="flex min-w-0 items-center gap-3">
      <a href={`#/${POSTER_TYPES[0].id}`} className="flex shrink-0 items-center gap-3">
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="hidden font-display text-[1.7rem] font-medium leading-none tracking-tight sm:inline">{BRAND.name}</span>
      </a>
      <nav className="flex min-w-0 gap-1 overflow-x-auto rounded-full border border-line bg-white p-1 [scrollbar-width:none] sm:ml-1">
        {POSTER_TYPES.map((p) => (
          <a key={p.id} href={`#/${p.id}`} title={p.description[lang]} aria-current={p.id === current ? 'page' : undefined}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${p.id === current ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>
            {p.name[lang]}
          </a>
        ))}
      </nav>
    </div>
  )
}
