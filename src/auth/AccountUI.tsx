import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ExternalLink, LogOut, UserRound, X } from 'lucide-react'
import { useLang, useT } from '../i18n/LanguageContext'
import { BRAND } from '../lib/brand'
import { LEGAL, isSupabaseConfigured } from '../lib/supabase'
import { useAuth } from './auth-context'

const STR = {
  en: {
    login: 'Log in', register: 'Create account', email: 'Email', password: 'Password', confirm: 'Confirm password',
    loginTitle: 'Welcome back', registerTitle: 'Save your designs',
    loginLead: 'Log in to keep your designs and presets on every device.',
    registerLead: `One account for ${BRAND.name} and Toolbox. Your designs sync between both.`,
    noAccount: 'New here?', haveAccount: 'Already have an account?', wait: 'Please wait…', mismatch: 'Passwords do not match.',
    created: 'Account created. If email confirmation is on, check your inbox before logging in.',
    accept: 'I am 18 or older, agree to the Terms of Service, and acknowledge the Privacy Policy.',
    acceptRequired: 'Please confirm you are 18+ and agree to the Terms.',
    terms: 'Terms', privacy: 'Privacy', accountTerms: 'Account terms', accountPrivacy: 'Account privacy', manage: 'Manage account', data: 'Export or delete data', logout: 'Log out',
    termsTitle: 'Review the account terms', termsLead: 'Accounts are available to adults aged 18 and over. Please read the documents before continuing.',
    agree: 'Agree and continue', suspended: 'This account is suspended. Designs are only kept in this browser.',
    noBackend: 'Accounts are not configured on this site.',
  },
  nl: {
    login: 'Aanmelden', register: 'Account maken', email: 'E-mail', password: 'Wachtwoord', confirm: 'Bevestig wachtwoord',
    loginTitle: 'Welkom terug', registerTitle: 'Bewaar je ontwerpen',
    loginLead: 'Meld je aan om je ontwerpen en presets op al je toestellen te bewaren.',
    registerLead: `Eén account voor ${BRAND.name} en Toolbox. Je ontwerpen synchroniseren tussen beide.`,
    noAccount: 'Nieuw hier?', haveAccount: 'Heb je al een account?', wait: 'Even geduld…', mismatch: 'Wachtwoorden komen niet overeen.',
    created: 'Account aangemaakt. Als e-mailbevestiging aanstaat, controleer dan je inbox voor je aanmeldt.',
    accept: 'Ik ben 18 jaar of ouder, ga akkoord met de gebruiksvoorwaarden en bevestig dat ik het privacybeleid heb gelezen (documenten in het Engels).',
    acceptRequired: 'Bevestig dat je 18+ bent en akkoord gaat met de voorwaarden.',
    terms: 'Voorwaarden', privacy: 'Privacy', accountTerms: 'Accountvoorwaarden', accountPrivacy: 'Account-privacy', manage: 'Account beheren', data: 'Gegevens exporteren of verwijderen', logout: 'Afmelden',
    termsTitle: 'Controleer de voorwaarden', termsLead: 'Accounts zijn alleen beschikbaar voor personen van 18 jaar en ouder. Lees de Engelstalige documenten voordat je verdergaat.',
    agree: 'Akkoord en doorgaan', suspended: 'Dit account is geschorst. Ontwerpen worden enkel in deze browser bewaard.',
    noBackend: 'Accounts zijn niet ingesteld op deze site.',
  },
}

export function Modal({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" className="relative w-full max-w-md rounded-2xl border border-line bg-card p-7 shadow-2xl">
        {onClose && <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full p-1.5 text-muted hover:bg-black/5 hover:text-ink"><X className="size-4" /></button>}
        {children}
      </div>
    </div>
  )
}

/**
 * Links to the legal documents. By default Printmade's own terms of sale and privacy policy
 * (#/terms, #/privacy); with `account`, the shared Toolbox account terms that sign-ups accept.
 */
export function LegalLinks({ account }: { account?: boolean }) {
  const t = useT(STR)
  if (account) return (
    <span className="inline-flex gap-4 text-xs text-muted">
      <a href={LEGAL.terms} target="_blank" rel="noreferrer" className="hover:text-ink">{t.accountTerms}</a>
      <a href={LEGAL.privacy} target="_blank" rel="noreferrer" className="hover:text-ink">{t.accountPrivacy}</a>
    </span>
  )
  return (
    <span className="inline-flex gap-4 text-xs text-muted">
      <a href="#/terms" className="hover:text-ink">{t.terms}</a>
      <a href="#/privacy" className="hover:text-ink">{t.privacy}</a>
    </span>
  )
}

export function AuthDialog({ initialMode = 'login', reason, onClose }: { initialMode?: 'login' | 'register'; reason?: string; onClose: () => void }) {
  const t = useT(STR)
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null); setNotice(null)
    if (mode === 'register' && !accepted) return setError(t.acceptRequired)
    if (mode === 'register' && password !== confirm) return setError(t.mismatch)
    setBusy(true)
    const { error: err } = mode === 'login' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (err) return setError(err)
    if (mode === 'register') { setNotice(t.created); setMode('login'); setPassword(''); setConfirm('') }
    else onClose()
  }

  return (
    <Modal onClose={onClose}>
      <p className="eyebrow">{BRAND.name}</p>
      <h2 className="mt-2 font-display text-4xl leading-none">{mode === 'login' ? t.loginTitle : t.registerTitle}</h2>
      <p className="mt-3 text-sm text-muted">{mode === 'login' ? t.loginLead : t.registerLead}</p>
      {reason && <p className="mt-4 rounded-lg border border-brass/30 bg-brass/10 px-3 py-2 text-sm text-ink">{reason}</p>}
      {!isSupabaseConfigured ? <p className="mt-6 text-sm text-rose-700">{t.noBackend}</p> : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block"><span className="eyebrow">{t.email}</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1.5" /></label>
          <label className="block"><span className="eyebrow">{t.password}</span>
            <input type="password" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1.5" /></label>
          {mode === 'register' && <>
            <label className="block"><span className="eyebrow">{t.confirm}</span>
              <input type="password" required minLength={6} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="field mt-1.5" /></label>
            <label className="flex items-start gap-2.5 pt-1 text-xs leading-5 text-muted">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 accent-ink" />
              <span>{t.accept} <LegalLinks account /></span>
            </label>
          </>}
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {notice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
          <button type="submit" disabled={busy} className="btn-ink w-full">{busy ? t.wait : mode === 'login' ? t.login : t.register}</button>
          <p className="pt-1 text-center text-sm text-muted">
            {mode === 'login' ? t.noAccount : t.haveAccount}{' '}
            <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null) }} className="font-semibold text-ink underline-offset-4 hover:underline">
              {mode === 'login' ? t.register : t.login}
            </button>
          </p>
        </form>
      )}
    </Modal>
  )
}

/** Shown when a logged-in account has not accepted the current terms (same RPC as Toolbox). */
export function TermsDialog() {
  const t = useT(STR)
  const { acceptTerms, signOut } = useAuth()
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Modal>
      <h2 className="font-display text-3xl leading-tight">{t.termsTitle}</h2>
      <p className="mt-3 text-sm text-muted">{t.termsLead}</p>
      <div className="mt-4"><LegalLinks account /></div>
      <label className="mt-5 flex items-start gap-2.5 text-sm">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 accent-ink" />{t.accept}
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!accepted || busy} className="btn-ink" onClick={async () => {
          setBusy(true); const r = await acceptTerms(); setBusy(false); if (r.error) setError(r.error)
        }}>{t.agree}</button>
        <button type="button" onClick={() => void signOut()} className="text-sm text-muted hover:text-ink">{t.logout}</button>
      </div>
    </Modal>
  )
}

export function AccountMenu({ onLogin }: { onLogin: () => void }) {
  const t = useT(STR)
  const { user, access, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!user) return <button type="button" onClick={onLogin} aria-label={t.login} className="btn-ghost shrink-0 px-2.5 sm:px-4"><UserRound className="size-4 sm:hidden" /><span className="hidden sm:inline">{t.login}</span></button>
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-label={user.email ?? 'Account'}
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-white text-sm font-semibold uppercase text-ink hover:border-ink/40 sm:size-10">
        {user.email?.[0] ?? <UserRound className="size-4" />}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 overflow-hidden rounded-xl border border-line bg-card text-sm shadow-xl">
          <p className="truncate border-b border-line px-4 py-3 text-muted">{user.email}</p>
          {access?.suspended && <p className="border-b border-line bg-amber-50 px-4 py-2 text-xs text-amber-800">{t.suspended}</p>}
          <a href={LEGAL.account} target="_blank" rel="noreferrer" className="flex items-center justify-between px-4 py-2.5 hover:bg-black/[0.03]">{t.manage}<ExternalLink className="size-3.5 text-muted" /></a>
          <a href={LEGAL.dataControls} target="_blank" rel="noreferrer" className="flex items-center justify-between px-4 py-2.5 hover:bg-black/[0.03]">{t.data}<ExternalLink className="size-3.5 text-muted" /></a>
          <button type="button" onClick={() => { setOpen(false); void signOut() }} className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-left hover:bg-black/[0.03]"><LogOut className="size-3.5" />{t.logout}</button>
        </div>
      )}
    </div>
  )
}

export function LanguageSwitch() {
  const { lang, setLang } = useLang()
  const other = lang === 'en' ? 'nl' : 'en'
  return <>
    {/* phones: one small button that switches to the other language */}
    <button type="button" onClick={() => setLang(other)} aria-label={other === 'nl' ? 'Nederlands' : 'English'}
      className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-white text-xs font-semibold uppercase text-muted hover:text-ink sm:hidden">{other}</button>
    <div className="hidden rounded-full border border-line bg-white p-0.5 text-xs font-semibold sm:flex">
      {(['en', 'nl'] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 uppercase transition ${lang === l ? 'bg-ink text-paper' : 'text-muted hover:text-ink'}`}>{l}</button>
      ))}
    </div>
  </>
}
