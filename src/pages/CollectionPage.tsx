import { useState } from 'react'
import { ArrowRight, Check, ImageOff } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../auth/AccountUI'
import { useAuth } from '../auth/auth-context'
import { useLang, useT } from '../i18n/LanguageContext'
import { BrandMark } from '../components/BrandMark'
import { BRAND } from '../lib/brand'
import { COLLECTIONS, POSTER_TYPES, type Collection, type PosterType } from '../posters/registry'
import { MOCKUP_STYLE } from '../posters/print'

const STR = {
  en: {
    eyebrow: 'Collection', designs: (n: number) => `${n} poster ${n === 1 ? 'design' : 'designs'}`,
    perks: ['Designed by you, in your browser', 'Print-ready PDF or PNG, A4 to 50 × 70 cm', 'Free preview · free account to download'],
    design: 'Design yours', more: 'More collections', explore: 'Explore',
  },
  nl: {
    eyebrow: 'Collectie', designs: (n: number) => `${n} ${n === 1 ? 'posterontwerp' : 'posterontwerpen'}`,
    perks: ['Door jou ontworpen, in je browser', 'Printklare PDF of PNG, A4 tot 50 × 70 cm', 'Gratis voorbeeld · gratis account om te downloaden'],
    design: 'Ontwerp de jouwe', more: 'Meer collecties', explore: 'Ontdekken',
  },
}

/** Preview image of a poster type in its default design (public/thumbs/<lang>/<id>.jpg). */
const thumb = (lang: string, id: string) => `/thumbs/${lang}/${id}.jpg`

/** The shop-like page of one collection: a hero and a product card per poster type. */
export function CollectionPage({ collection }: { collection: Collection }) {
  const t = useT(STR)
  const { lang } = useLang()
  const auth = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const items = POSTER_TYPES.filter((p) => p.collection === collection.id)
  const others = COLLECTIONS.filter((c) => c.id !== collection.id)

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
        <BrandMark collection={collection.id} />
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <LanguageSwitch />
          <AccountMenu onLogin={() => setAuthOpen(true)} />
        </div>
      </header>

      <main>
        <section className="stage-wall border-b border-line">
          <div className="mx-auto max-w-6xl px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-20">
            <p className="eyebrow">{t.eyebrow} · {collection.name[lang]}</p>
            <h1 className="mt-3 max-w-3xl font-display text-5xl leading-[0.95] tracking-tight sm:text-7xl">{collection.headline[lang]}</h1>
            <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">{collection.intro[lang]}</p>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {t.perks.map((p) => <li key={p} className="flex items-center gap-2"><Check className="size-4 text-brass" />{p}</li>)}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
          <p className="eyebrow mb-6">{t.designs(items.length)}</p>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p, i) => <ProductCard key={p.id} poster={p} lang={lang} cta={t.design} eager={i < 3} />)}
          </div>
        </section>

        <section className="border-t border-line bg-card">
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
            <p className="eyebrow mb-5">{t.more}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {others.map((c) => {
                const first = POSTER_TYPES.find((p) => p.collection === c.id)
                return (
                  <a key={c.id} href={`#/collection/${c.id}`} className="group flex items-center gap-5 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/30 hover:shadow-lg">
                    <span className="stage-wall flex aspect-square w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl">
                      {first && <img src={thumb(lang, first.id)} alt="" loading="lazy" className="w-12 shadow-md transition duration-500 group-hover:scale-105" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-2xl leading-tight">{c.name[lang]}</span>
                      <span className="mt-1 block text-sm text-muted">{c.headline[lang]}</span>
                      <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold group-hover:text-brass">{t.explore}<ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
                    </span>
                  </a>
                )
              })}
            </div>
          </div>
        </section>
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

function ProductCard({ poster, lang, cta, eager }: { poster: PosterType; lang: 'en' | 'nl'; cta: string; eager: boolean }) {
  const [missing, setMissing] = useState(false)
  return (
    <a href={`#/${poster.id}`} className="group block">
      <div className="stage-wall relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-2xl">
        <div className="poster-shadow w-[58%] transition duration-500 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03]" style={MOCKUP_STYLE.black}>
          {missing
            ? <div className="flex aspect-[297/420] items-center justify-center bg-paper text-muted"><ImageOff className="size-6" /></div>
            : <img src={thumb(lang, poster.id)} alt={poster.name[lang]} loading={eager ? 'eager' : 'lazy'} onError={() => setMissing(true)} className="block aspect-[297/420] w-full object-cover" />}
        </div>
      </div>
      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl leading-tight">{poster.name[lang]}</h2>
          <p className="mt-1 text-sm text-muted">{poster.description[lang]}</p>
        </div>
      </div>
      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition group-hover:bg-ink/85">
        {cta}<ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </a>
  )
}
