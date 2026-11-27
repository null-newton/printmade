import { useState } from 'react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../auth/AccountUI'
import { useAuth } from '../auth/auth-context'
import { useLang } from '../i18n/LanguageContext'
import { BrandMark } from '../components/BrandMark'
import { BRAND } from '../lib/brand'
import { COLLECTIONS, POSTER_TYPES } from '../posters/registry'
import { MOCKUP_STYLE } from '../posters/print'

const COUNT = { en: (n: number) => `${n} posters`, nl: (n: number) => `${n} posters` }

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
        </div>
      </header>

      <main className="stage-wall flex-1">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-24">
          <h1 className="text-center font-display text-6xl leading-none tracking-tight sm:text-8xl">{BRAND.name}</h1>
          <p className="mt-4 text-center text-base text-muted sm:text-lg">{BRAND.tagline[lang]}</p>

          <div className="mt-12 grid grid-cols-2 gap-4 sm:mt-16 sm:gap-6 lg:grid-cols-4">
            {COLLECTIONS.map((c) => {
              const posters = POSTER_TYPES.filter((p) => p.collection === c.id)
              return (
                <a key={c.id} href={`#/collection/${c.id}`} className="group block rounded-2xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-xl sm:p-4">
                  <span className="flex aspect-square items-center justify-center rounded-xl bg-paper">
                    <span className="poster-shadow block w-[46%] transition duration-500 group-hover:scale-[1.04]" style={MOCKUP_STYLE.black}>
                      <img src={`/thumbs/${lang}/${posters[0]?.id}.jpg`} alt="" className="block aspect-[297/420] w-full object-cover" />
                    </span>
                  </span>
                  <span className="mt-3 flex flex-col gap-0.5 px-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                    <span className="min-w-0 truncate font-display text-2xl leading-tight sm:text-3xl">{c.name[lang]}</span>
                    <span className="shrink-0 text-xs text-muted">{COUNT[lang](posters.length)}</span>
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
