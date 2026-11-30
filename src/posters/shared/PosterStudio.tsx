import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Bookmark, Check, Cloud, Download, FileDown, HardDrive, ImageDown, Loader2, Lock, Trash2 } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../../auth/AccountUI'
import { useAuth } from '../../auth/auth-context'
import { useMockup } from '../../hooks/useMockup'
import { isSample } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { BrandMark } from '../../components/BrandMark'
import { Field, Section, Segmented, Switch } from '../../components/controls'
import { BRAND } from '../../lib/brand'
import { CartButton, OrderPrint } from '../../shop/ui'
import { POSTER_TYPES } from '../registry'
import { MOCKUP_STYLE, PAPERS, type Mockup } from '../print'
import { downloadVectorPdf } from './vectorPdf'

/**
 * The page every poster type shares: top bar with download, the step editor on
 * the left (plus "My designs"), and the poster on the stage. A poster type only
 * supplies its steps and a `draw` function. Used by the map posters; the sky
 * posters predate it and still carry their own copy.
 */

const STR = {
  en: {
    next: 'Next', designs: 'My designs',
    designsLead: 'Save a design to reuse it — a house style for gifts, or a finished design to reprint later.',
    presetPh: 'Name, e.g. Our first home', save: 'Save', includeMoment: 'Include place & words', noPresets: 'No saved designs yet.',
    styleOnly: 'Style only', full: 'Full design', apply: 'Use this design', remove: 'Delete', replaceHint: 'Saving under an existing name replaces it.', applied: 'Applied',
    download: 'Download', loginToDownload: 'Log in or create a free account to download your design without the preview watermark.', watermark: 'PREVIEW', exportTitle: 'Download your design', quality: 'Quality', draft: 'Draft · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF for printing', png: 'PNG image', exporting: 'Preparing…',
    exportNote: 'Print-ready file at the exact paper size, edge to edge.', format: 'Format',
    mockup: 'Preview frame', mNone: 'None', mBlack: 'Black', mOak: 'Oak', mWhite: 'White',
    savedLocal: 'Saved in this browser', savedCloud: 'Saved to your account', saving: 'Saving…', saveFailed: 'Not saved', loginToSync: 'Log in to sync',
  },
  nl: {
    next: 'Volgende', designs: 'Mijn ontwerpen',
    designsLead: 'Bewaar een ontwerp om het te hergebruiken — een huisstijl voor cadeaus, of een afgewerkt ontwerp om later opnieuw te printen.',
    presetPh: 'Naam, bv. Ons eerste huis', save: 'Opslaan', includeMoment: 'Plaats en woorden meenemen', noPresets: 'Nog geen bewaarde ontwerpen.',
    styleOnly: 'Alleen stijl', full: 'Volledig ontwerp', apply: 'Dit ontwerp gebruiken', remove: 'Verwijderen', replaceHint: 'Opslaan onder een bestaande naam vervangt het.', applied: 'Toegepast',
    download: 'Downloaden', loginToDownload: 'Meld je aan of maak een gratis account om je ontwerp zonder voorbeeld-watermerk te downloaden.', watermark: 'VOORBEELD', exportTitle: 'Je ontwerp downloaden', quality: 'Kwaliteit', draft: 'Concept · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF om te printen', png: 'PNG-afbeelding', exporting: 'Bezig…',
    exportNote: 'Printklaar bestand op het exacte papierformaat, tot aan de rand.', format: 'Formaat',
    mockup: 'Voorbeeldlijst', mNone: 'Geen', mBlack: 'Zwart', mOak: 'Eik', mWhite: 'Wit',
    savedLocal: 'Bewaard in deze browser', savedCloud: 'Bewaard in je account', saving: 'Opslaan…', saveFailed: 'Niet opgeslagen', loginToSync: 'Meld je aan om te synchroniseren',
  },
}

export interface Preset { id: string; name: string; thumb?: string; withMoment: boolean; settings: Record<string, unknown> }
export interface BaseConfig { paper: string; dpi: number; presets: Preset[] }
/** Draw the poster into `canvas` at w × h pixels; `watermark` is set for previews of logged-out visitors. */
export type Draw = (canvas: HTMLCanvasElement, w: number, h: number, watermark?: string) => void

/** older saved settings may still hold a `mockup`; it is a preference now (useMockup), not part of a design */
const UI_KEYS = ['presets', 'mockup']
const PREVIEW_PX = 2000
const HOVER_ZOOM = 2.6

export function PosterStudio<C extends BaseConfig>({ appId, config, setConfig, loading, saving, error, steps, draw, momentKeys, fileName, pdfTitle, footer, status, loadingText, background, ready = true }: {
  appId: string
  config: C
  setConfig: (updater: (c: C) => C) => void
  loading: boolean
  saving: boolean
  error: string | null
  steps: { id: string; label: string; content: ReactNode }[]
  /** null while the poster can't be drawn yet (data loading) */
  draw: Draw | null
  /** config keys that describe the place/moment/words rather than the style (left out of "style only" designs) */
  momentKeys: string[]
  fileName: string
  pdfTitle: string
  footer: ReactNode
  /** shown over the stage, e.g. while map data loads */
  status?: ReactNode
  loadingText: string
  background: string
  /** false while data the poster needs is still loading (preview shows, download waits) */
  ready?: boolean
}) {
  const t = useT(STR)
  const auth = useAuth()
  const [mockup, setMockup] = useMockup()
  const canDownload = Boolean(auth.user && !auth.needsTerms && !auth.loading)
  // `?sample` on the dev server draws without the watermark, for the collection thumbnails
  const watermark = canDownload || (import.meta.env.DEV && isSample()) ? undefined : `${BRAND.name.toUpperCase()} · ${t.watermark}`
  const set = <K extends keyof C>(key: K, value: C[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const allSteps = [...steps, { id: 'designs', label: t.designs, content: null }]
  const [step, setStep] = useState(steps[0].id)
  const [authOpen, setAuthOpen] = useState<false | 'login' | 'download'>(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exporting, setExporting] = useState<'pdf' | 'png' | null>(null)
  const [presetName, setPresetName] = useState('')
  const [withMoment, setWithMoment] = useState(true)
  const [justApplied, setJustApplied] = useState<string | null>(null)
  const previewRef = useRef<HTMLCanvasElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const zoomAt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }
  const paper = PAPERS[config.paper] ?? PAPERS.a3

  // When a redraw is slow (a new map area, thousands of streets), wait for a pause in the
  // changes (a slider being dragged, fast typing) instead of drawing every step.
  const lastDrawMs = useRef(0)
  useEffect(() => {
    if (!draw || !previewRef.current) return
    const run = () => {
      const t0 = performance.now()
      draw(previewRef.current!, PREVIEW_PX, (PREVIEW_PX * paper.h) / paper.w, watermark)
      lastDrawMs.current = performance.now() - t0
    }
    if (lastDrawMs.current > 80) { const id = setTimeout(run, 160); return () => clearTimeout(id) }
    const id = requestAnimationFrame(run)
    return () => cancelAnimationFrame(id)
  }, [draw, paper.w, paper.h, watermark])

  useEffect(() => {
    if (!exportOpen) return
    const close = (e: MouseEvent) => !exportRef.current?.contains(e.target as Node) && setExportOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [exportOpen])

  const exportFile = async (kind: 'pdf' | 'png') => {
    if (!canDownload) { setAuthOpen('download'); return }
    if (!draw || !ready) return
    setExporting(kind)
    try {
      await new Promise((r) => setTimeout(r, 30))
      if (kind === 'pdf') {
        await downloadVectorPdf({ draw, paper, dpi: config.dpi, title: pdfTitle, fileName: `${BRAND.slug}-${fileName}` })
        return
      }
      let pw = (paper.w / 25.4) * config.dpi, ph = (paper.h / 25.4) * config.dpi
      const MAX = 14_000_000 // Safari's canvas area limit is ~16.7M px
      if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
      const canvas = document.createElement('canvas')
      draw(canvas, pw, ph)
      const base = `${BRAND.slug}-${fileName}`
      if (kind === 'png') {
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
        if (!blob) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob); a.download = `${base}.png`; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      } else {
        const { jsPDF } = await import('jspdf')
        const doc = new jsPDF({ unit: 'mm', format: [paper.w, paper.h], orientation: paper.w > paper.h ? 'landscape' : 'portrait', compress: true })
        doc.setProperties({ title: pdfTitle, creator: BRAND.name })
        doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, paper.w, paper.h, undefined, 'FAST')
        doc.save(`${base}.pdf`)
      }
    } finally { setExporting(null) }
  }

  const presets = config.presets
  const savePreset = () => {
    const name = presetName.trim()
    if (!name || !draw) return
    const settings: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(config)) if (!UI_KEYS.includes(k) && (withMoment || !momentKeys.includes(k))) settings[k] = v
    let thumb: string | undefined
    try {
      const c = document.createElement('canvas')
      draw(c, 150, (150 * paper.h) / paper.w)
      thumb = c.toDataURL('image/jpeg', 0.72)
    } catch { /* optional */ }
    const existing = presets.find((p) => p.name.toLowerCase() === name.toLowerCase())
    const preset: Preset = { id: existing?.id ?? Math.random().toString(36).slice(2, 10), name, thumb, withMoment, settings }
    set('presets', (existing ? presets.map((p) => (p.id === existing.id ? preset : p)) : [...presets, preset]) as C['presets'])
    setPresetName('')
  }
  const applyPreset = (p: Preset) => {
    setConfig((c) => ({ ...c, ...(p.settings as Partial<C>), presets: c.presets }))
    setJustApplied(p.id)
    setTimeout(() => setJustApplied((id) => (id === p.id ? null : id)), 1500)
  }

  const saveState = auth.user
    ? error ? { icon: <Cloud className="size-3.5" />, text: t.saveFailed, cls: 'text-rose-700' }
      : saving ? { icon: <Loader2 className="size-3.5 animate-spin" />, text: t.saving, cls: 'text-muted' }
      : auth.canSave ? { icon: <Check className="size-3.5" />, text: t.savedCloud, cls: 'text-muted' }
      : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }
    : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }

  const stepIndex = allSteps.findIndex((s) => s.id === step)
  const nextStep = allSteps[stepIndex + 1]

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
        <BrandMark current={appId} />
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <span className={`hidden items-center gap-1.5 text-xs 2xl:flex ${saveState.cls}`}>{saveState.icon}{saveState.text}</span>
          <LanguageSwitch />
          <AccountMenu onLogin={() => setAuthOpen('login')} />
          <CartButton hideOnPhone />
          <div ref={exportRef} className="relative">
            <button type="button" onClick={() => (canDownload ? setExportOpen(!exportOpen) : setAuthOpen('download'))} disabled={!draw || !ready || auth.loading} className="btn-ghost hidden px-4 md:inline-flex" title={t.download}>{canDownload ? <Download className="size-4" /> : <Lock className="size-4" />}<span className="hidden xl:inline">{t.download}</span></button>
            {exportOpen && (
              <div className="absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-5 shadow-2xl">
                <h2 className="font-display text-2xl leading-none">{t.exportTitle}</h2>
                <p className="mt-2 text-xs text-muted">{t.exportNote}</p>
                <div className="mt-4 space-y-3">
                  <Field label={t.format}><PaperSelect value={config.paper} onChange={(v) => set('paper', v)} /></Field>
                  <Field label={t.quality}><Segmented value={config.dpi} onChange={(v) => set('dpi', v)} options={[[150, t.draft], [300, t.print]]} /></Field>
                </div>
                <div className="mt-5 grid gap-2">
                  <button type="button" disabled={!!exporting} onClick={() => void exportFile('pdf')} className="btn-ink w-full">
                    {exporting === 'pdf' ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}{exporting === 'pdf' ? t.exporting : t.pdf}
                  </button>
                  <button type="button" disabled={!!exporting} onClick={() => void exportFile('png')} className="btn-ghost w-full">
                    {exporting === 'png' ? <Loader2 className="size-4 animate-spin" /> : <ImageDown className="size-4" />}{exporting === 'png' ? t.exporting : t.png}
                  </button>
                </div>
              </div>
            )}
          </div>
          <OrderPrint posterId={POSTER_TYPES.find((p) => p.appId === appId)?.id ?? appId} label={pdfTitle} pdfTitle={pdfTitle} paper={config.paper} setPaper={(v) => set('paper', v)}
            draw={draw} ready={ready} design={config as unknown as Record<string, unknown>} />
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="order-2 flex min-h-0 w-full shrink-0 flex-col border-line bg-card lg:order-1 lg:w-[420px] lg:border-r">
          <nav className="flex shrink-0 overflow-x-auto border-b border-line px-2 pt-3 [scrollbar-width:none]">
            {allSteps.map((s, i) => (
              <button key={s.id} type="button" onClick={() => setStep(s.id)}
                className={`group relative flex shrink-0 items-baseline gap-1 px-2.5 pb-3 pt-1 text-[13px] font-medium transition ${step === s.id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
                {s.id !== 'designs' && <span className="font-display text-xs italic text-brass">{String(i + 1).padStart(2, '0')}</span>}
                {s.label}
                {s.id === 'designs' && presets.length > 0 && <span className="rounded-full bg-ink/8 px-1.5 text-[10px] tabular-nums">{presets.length}</span>}
                <span className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full transition ${step === s.id ? 'bg-ink' : 'bg-transparent'}`} />
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <p className="animate-pulse px-6 py-8 text-sm text-muted">{loadingText}</p>
              : step !== 'designs' ? allSteps.find((s) => s.id === step)?.content : (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.designs}</h2>
                    <p className="mt-2 text-sm text-muted">{t.designsLead}</p>
                  </div>
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); savePreset() }}>
                    <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder={t.presetPh} maxLength={40} className="field min-w-0 flex-1" />
                    <button type="submit" disabled={!presetName.trim() || !draw} className="btn-ink"><Bookmark className="size-4" />{t.save}</button>
                  </form>
                  <Switch checked={withMoment} onChange={setWithMoment}>{t.includeMoment}</Switch>
                  <p className="text-xs text-muted">{t.replaceHint}{!auth.user && <> · <button type="button" onClick={() => setAuthOpen('login')} className="font-medium text-brass hover:text-ink">{t.loginToSync}</button></>}</p>
                  {presets.length === 0 ? <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{t.noPresets}</p> : (
                    <div className="grid grid-cols-3 gap-3">
                      {presets.map((p) => (
                        <div key={p.id} className="group relative">
                          <button type="button" onClick={() => applyPreset(p)} title={t.apply} className="block w-full text-left">
                            <span className="block overflow-hidden rounded-md shadow-sm ring-1 ring-line transition group-hover:shadow-md group-hover:ring-ink/40">
                              {p.thumb ? <img src={p.thumb} alt="" className="block aspect-[3/4] w-full object-cover" />
                                : <span className="flex aspect-[3/4] items-center justify-center bg-paper text-muted"><Bookmark className="size-5" /></span>}
                            </span>
                            <span className="mt-1.5 block truncate text-xs font-semibold">{p.name}</span>
                            <span className="block text-[10px] text-muted">{justApplied === p.id ? <span className="text-emerald-700">{t.applied} ✓</span> : p.withMoment ? t.full : t.styleOnly}</span>
                          </button>
                          <button type="button" onClick={() => set('presets', presets.filter((x) => x.id !== p.id) as C['presets'])} title={t.remove} aria-label={t.remove}
                            className="absolute right-1 top-1 rounded-full bg-white/90 p-1.5 text-muted opacity-0 shadow transition hover:text-rose-700 focus:opacity-100 group-hover:opacity-100">
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-6 py-3">
            <LegalLinks />
            {nextStep && (
              <button type="button" onClick={() => setStep(nextStep.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-brass">
                {t.next}: {nextStep.label}<ArrowRight className="size-4" />
              </button>
            )}
          </div>
        </aside>

        <section className="stage-wall relative order-1 flex min-h-[70vh] flex-1 flex-col items-center justify-center px-6 pb-24 pt-6 lg:order-2 lg:min-h-0 lg:px-8 lg:pb-16">
          <div className="poster-shadow" style={{
            ...MOCKUP_STYLE[mockup],
            width: `min(100%, calc((min(100vh, 1400px) - 11.5rem) * ${paper.w / paper.h}))`,
            maxWidth: paper.w >= paper.h ? '900px' : '820px',
          }}>
            <div className="relative cursor-zoom-in overflow-hidden" onPointerMove={zoomAt} onPointerEnter={zoomAt} onPointerLeave={() => setZoom(null)}>
              <canvas ref={previewRef} className="block h-auto w-full transition-transform duration-200 ease-out" style={{
                aspectRatio: `${paper.w} / ${paper.h}`, background,
                transform: zoom ? `scale(${HOVER_ZOOM})` : undefined,
                transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : undefined,
              }} />
              {mockup !== 'none' && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .15)' }} />}
              {status && <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center"><span className="inline-flex items-center gap-2 rounded-full bg-white/92 px-4 py-2 text-xs font-medium text-ink shadow-lg">{status}</span></div>}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-muted">
            <span>{paper.label}{footer ? <> · {footer}</> : null}</span>
            <div className="flex items-center gap-2">
              <span className="eyebrow hidden sm:inline">{t.mockup}</span>
              {(['none', 'black', 'oak', 'white'] as Mockup[]).map((m) => (
                <button key={m} type="button" onClick={() => setMockup(m)} title={{ none: t.mNone, black: t.mBlack, oak: t.mOak, white: t.mWhite }[m]}
                  className={`size-6 rounded-full transition ${mockup === m ? 'ring-2 ring-ink ring-offset-2 ring-offset-stage' : 'ring-1 ring-black/15 hover:ring-ink/50'}`}
                  style={m === 'none' ? { background: 'repeating-linear-gradient(45deg,#fff 0 3px,#ddd 3px 6px)' } : MOCKUP_STYLE[m]} />
              ))}
            </div>
          </div>
        </section>
      </main>

      {authOpen && <AuthDialog reason={authOpen === 'download' ? t.loginToDownload : undefined} onClose={() => setAuthOpen(false)} />}
      {auth.needsTerms && <TermsDialog />}
    </div>
  )
}

export function PaperSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="field">
      {Object.entries(PAPERS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
    </select>
  )
}

/** Theme swatches showing the current poster in each theme (rendered while visible). */
export function ThemeGrid({ themes, value, onPick, paper, drawThumb }: {
  themes: Record<string, { name: { en: string; nl: string }; bg: string }>
  value: string
  onPick: (id: string) => void
  paper: string
  /** draws the poster in a theme; null while it can't be drawn */
  drawThumb: ((themeId: string, canvas: HTMLCanvasElement, w: number, h: number) => void) | null
}) {
  const { lang } = useLang()
  const p = PAPERS[paper] ?? PAPERS.a3
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!drawThumb) return
    const id = setTimeout(() => {
      const c = document.createElement('canvas')
      const next: Record<string, string> = {}
      for (const key of Object.keys(themes)) {
        drawThumb(key, c, 150, (150 * p.h) / p.w)
        next[key] = c.toDataURL('image/jpeg', 0.8)
      }
      setThumbs(next)
    }, 300)
    return () => clearTimeout(id)
  }, [drawThumb, themes, p.w, p.h])
  return (
    <div className="mt-2 grid grid-cols-4 gap-2.5 sm:grid-cols-7 lg:grid-cols-4">
      {Object.entries(themes).map(([id, th]) => (
        <button key={id} type="button" onClick={() => onPick(id)} className="group text-left">
          <span className={`block overflow-hidden rounded-md transition ${value === id ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : 'ring-1 ring-line group-hover:ring-ink/40'}`}
            style={{ aspectRatio: `${p.w} / ${p.h}`, background: th.bg }}>
            {thumbs[id] && <img src={thumbs[id]} alt="" className="block size-full" />}
          </span>
          <span className={`mt-1.5 block truncate text-[11px] ${value === id ? 'font-semibold text-ink' : 'text-muted'}`}>{th.name[lang]}</span>
        </button>
      ))}
    </div>
  )
}
