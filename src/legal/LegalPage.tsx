import { useLang } from '../i18n/LanguageContext'
import { BUSINESS, LEGAL_DATE, PRIVACY, SHOP_PRIVACY_VERSION, SHOP_TERMS_VERSION, TERMS } from './content'
import { ShopShell } from '../shop/ui'

const STR = {
  en: { effective: 'Effective', version: 'Version', contents: 'Contents', other: { terms: 'Privacy Policy', privacy: 'Terms of Sale & Use' }, contact: 'Questions?' },
  nl: { effective: 'Geldig vanaf', version: 'Versie', contents: 'Inhoud', other: { terms: 'Privacybeleid', privacy: 'Verkoop- en gebruiksvoorwaarden' }, contact: 'Vragen?' },
}

/** #/terms and #/privacy: Printmade's own documents, in the visitor's language. */
export function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const { lang, locale } = useLang()
  const t = STR[lang]
  const doc = (kind === 'terms' ? TERMS : PRIVACY)[lang]
  const date = new Date(`${LEGAL_DATE}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <ShopShell narrow>
      <article className="rounded-2xl border border-line bg-card p-6 sm:p-10">
        <p className="eyebrow">{t.effective} {date} · {t.version} {kind === 'terms' ? SHOP_TERMS_VERSION : SHOP_PRIVACY_VERSION}</p>
        <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">{doc.title}</h1>
        <p className="mt-3 text-muted">{doc.lead}</p>

        <nav aria-label={t.contents} className="mt-8 rounded-xl border border-line bg-paper/60 p-4 sm:p-5">
          <p className="eyebrow">{t.contents}</p>
          <ol className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.title}>
                <a href={`#/${kind}`} onClick={(e) => { e.preventDefault(); document.getElementById(`s${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
                  className="flex gap-2 py-0.5 hover:text-brass"><span className="font-display italic text-brass">{String(i + 1).padStart(2, '0')}</span>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 space-y-9">
          {doc.sections.map((s, i) => (
            <section key={s.title} id={`s${i}`} className="scroll-mt-24">
              <h2 className="flex items-baseline gap-3 font-display text-2xl sm:text-3xl"><span className="text-base italic text-brass">{String(i + 1).padStart(2, '0')}</span>{s.title}</h2>
              {s.paragraphs.map((p) => <p key={p} className="mt-3 text-[15px] leading-relaxed text-ink/85">{p}</p>)}
            </section>
          ))}
        </div>

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-sm">
          <a href={kind === 'terms' ? '#/privacy' : '#/terms'} className="font-medium hover:text-brass">{t.other[kind]} →</a>
          <span className="text-muted">{t.contact} <a href={`mailto:${BUSINESS.email}`} className="text-ink underline hover:text-brass">{BUSINESS.email}</a></span>
        </footer>
      </article>
    </ShopShell>
  )
}
