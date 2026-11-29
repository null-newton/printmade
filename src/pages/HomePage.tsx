import { useState } from 'react'
import { WandSparkles } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../auth/AccountUI'
import { useAuth } from '../auth/auth-context'
import { useLang } from '../i18n/LanguageContext'
import { BrandMark } from '../components/BrandMark'
import { CartButton } from '../shop/ui'
import { BRAND } from '../lib/brand'
import { COLLECTIONS, POSTER_TYPES } from '../posters/registry'
import { MOCKUP_STYLE } from '../posters/print'

/** Marks a collection as made with the generator, as opposed to premade designs. */
const GENERATIVE = { en: 'Tool', nl: 'Tool' }

const COUNT = { en: (n: number) => `${n} ${n === 1 ? 'product' : 'products'}`, nl: (n: number) => `${n} ${n === 1 ? 'product' : 'producten'}` }

/** The landing page: the name, one line, and a button per collection. */
export function HomePage() {
  const { lang } = useLang()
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
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-14">
          <h1 className="sr-only">{BRAND.name}: {BRAND.tagline[lang]}</h1>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {COLLECTIONS.map((c) => {
              const posters = POSTER_TYPES.filter((p) => p.collection === c.id)
              return (
                <a key={c.id} href={`#/collection/${c.id}`} className="group block rounded-2xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-xl sm:p-4">
                  <span className="flex aspect-square items-center justify-center rounded-xl bg-paper">
                    <span className="poster-shadow block w-[46%] transition duration-500 group-hover:scale-[1.04]" style={MOCKUP_STYLE.black}>
                      <img src={`/thumbs/${lang}/${posters[0]?.id}.jpg`} alt="" className="block aspect-[297/420] w-full object-cover" />
                    </span>
                  </span>
                  {/* name and count on the left, the tool badge in the tile's bottom-right corner */}
                  <span className="mt-3 flex items-end justify-between gap-2 px-1">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate font-display text-2xl leading-tight sm:text-3xl">{c.name[lang]}</span>
                      <span className="text-xs text-muted">{COUNT[lang](posters.length)}</span>
                    </span>
                    <span className="flex shrink-0 items-center rounded-full border border-line bg-card/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-brass" title={GENERATIVE[lang]}>
                      <WandSparkles className="size-3 shrink-0" />
                      {/* the label slides open while the tile is hovered */}
                      <span className="grid grid-cols-[minmax(0,0fr)] transition-[grid-template-columns] duration-300 ease-out group-hover:grid-cols-[minmax(0,1fr)]">
                        <span className="min-w-0 overflow-hidden whitespace-nowrap"><span className="pl-1">{GENERATIVE[lang]}</span></span>
                      </span>
                    </span>
                  </span>
                </a>
              )
            })}
          </div>
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-6 sm:px-8">
        <span className="font-display text-xl">{BRAND.name}</span>
        <LegalLinks />
      </footer>

      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} />}
      {auth.needsTerms && <TermsDialog />}
    </div>
  )
}
