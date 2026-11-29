import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, Cloud, Download, FileDown, HardDrive, ImageDown, Loader2, Lock, Trash2 } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../../auth/AccountUI'
import { useAuth } from '../../auth/auth-context'
import { useMockup } from '../../hooks/useMockup'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { BrandMark } from '../../components/BrandMark'
import { CartButton, OrderPrint } from '../../shop/ui'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { BRAND } from '../../lib/brand'
import { downloadVectorPdf } from '../shared/vectorPdf'
import { MOCKUP_STYLE, PAPERS, type Mockup } from '../print'
import { FONTS, THEMES, loadPosterFonts, type Palette } from '../star-map/render'
import { allTimeZones, dms } from '../star-map/time'
import { renderDaylight, type DaylightOptions } from './render'
import { daylightYear, formatClock, formatLength, yearStats } from './sun'

const APP_ID = 'daylight'

const STR = {
  en: {
    steps: { moment: 'Place', text: 'Words', style: 'Style', chart: 'Daylight', designs: 'My designs' },
    next: 'Next', loading: 'Following the Sun…',
    momentTitle: 'Where & which year', momentLead: 'Every sunrise and sunset of one year, seen from one place. Mark a day that matters: a birthday, a wedding, the day you moved in.',
    year: 'Year', zone: 'Time zone', dst: 'Follow daylight saving time', dstNote: 'Off: the clock stays on standard time all year, so the curves run smoothly.',
    markDay: 'Mark a day', markDate: 'Day to mark',
    longest: 'Longest day', shortest: 'Shortest day', earliest: 'Earliest sunrise', latest: 'Latest sunset', none: 'None this year',
    textTitle: 'The words', textLead: 'A title, a dedication and the details of the place.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Emma & Noah', placeLabel: 'Place name',
    showPlace: 'Show place', showCoords: 'Show coordinates', showStats: 'Show longest & shortest day', showMark: 'Show the marked day\'s sunrise & sunset',
    layout: 'Layout', poster: 'With text', mapOnly: 'Chart only', frame: 'Fine border around the design',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format',
    ring: 'Border', ringNone: 'None', ringThin: 'Thin', ringDouble: 'Double', ringTicks: 'Day ticks',
    colors: 'Custom colours', bg: 'Paper', night: 'Night', day: 'Daylight', grid: 'Grid', accent: 'Accent', textColor: 'Text', resetColors: 'Reset to theme', glow: 'Glow',
    natural: 'Natural colours (night blue, sunset, gold)',
    chartTitle: 'The chart', shape: 'Shape', radial: 'Year clock', linear: 'Chart',
    shapeNote: 'Year clock: each day is a spoke from midnight at the centre to midnight at the edge, starting with 1 January at the top.',
    twilight: 'Twilight bands', curves: 'Sunrise & sunset lines', hours: 'Hour grid', months: 'Month names', seasons: 'Solstices & equinoxes', centerYear: 'Year in the centre',
    designsTitle: 'My designs', designsLead: 'Save a design to reuse it — a house style for gifts, or a finished design to reprint later.',
    presetPh: 'Name, e.g. Our first home', save: 'Save', includeMoment: 'Include place, year & words', noPresets: 'No saved designs yet.',
    styleOnly: 'Style only', full: 'Full design', apply: 'Use this design', remove: 'Delete', replaceHint: 'Saving under an existing name replaces it.', applied: 'Applied',
    download: 'Download', loginToDownload: 'Log in or create a free account to download your design without the preview watermark.', watermark: 'PREVIEW', exportTitle: 'Download your design', quality: 'Quality', draft: 'Draft · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF for printing', png: 'PNG image', exporting: 'Preparing…',
    exportNote: 'Print-ready file at the exact paper size, edge to edge.',
    mockup: 'Preview frame', mNone: 'None', mBlack: 'Black', mOak: 'Oak', mWhite: 'White',
    savedLocal: 'Saved in this browser', savedCloud: 'Saved to your account', saving: 'Saving…', saveFailed: 'Not saved',
    statsLine: (a: string, b: string) => `Longest day ${a} · Shortest ${b}`,
    markLine: (d: string, r: string, s: string) => `${d} · sunrise ${r} · sunset ${s}`,
    noRise: 'no sunrise', noSet: 'no sunset',
    footer: (n: number) => `${n} days`,
    defaultTitle: 'A year of daylight', loginToSync: 'Log in to sync',
  },
  nl: {
    steps: { moment: 'Plaats', text: 'Woorden', style: 'Stijl', chart: 'Daglicht', designs: 'Mijn ontwerpen' },
    next: 'Volgende', loading: 'De zon volgen…',
    momentTitle: 'Waar en welk jaar', momentLead: 'Elke zonsopkomst en zonsondergang van één jaar, gezien vanaf één plek. Markeer een dag die telt: een verjaardag, een trouwdag, de dag dat je verhuisde.',
    year: 'Jaar', zone: 'Tijdzone', dst: 'Zomertijd volgen', dstNote: 'Uit: de klok blijft het hele jaar op standaardtijd, zodat de lijnen vloeiend lopen.',
    markDay: 'Een dag markeren', markDate: 'Te markeren dag',
    longest: 'Langste dag', shortest: 'Kortste dag', earliest: 'Vroegste zonsopkomst', latest: 'Laatste zonsondergang', none: 'Geen dit jaar',
    textTitle: 'De woorden', textLead: 'Een titel, een opdracht en de details van de plek.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Emma & Noah', placeLabel: 'Plaatsnaam',
    showPlace: 'Plaats tonen', showCoords: 'Coördinaten tonen', showStats: 'Langste en kortste dag tonen', showMark: 'Zonsopkomst en -ondergang van de gemarkeerde dag tonen',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen grafiek', frame: 'Fijne rand rond het ontwerp',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat',
    ring: 'Rand', ringNone: 'Geen', ringThin: 'Dun', ringDouble: 'Dubbel', ringTicks: 'Dagstreepjes',
    colors: 'Eigen kleuren', bg: 'Papier', night: 'Nacht', day: 'Daglicht', grid: 'Raster', accent: 'Accent', textColor: 'Tekst', resetColors: 'Terug naar thema', glow: 'Gloed',
    natural: 'Natuurlijke kleuren (nachtblauw, zonsondergang, goud)',
    chartTitle: 'De grafiek', shape: 'Vorm', radial: 'Jaarklok', linear: 'Grafiek',
    shapeNote: 'Jaarklok: elke dag is een spaak van middernacht in het midden tot middernacht aan de rand, met 1 januari bovenaan.',
    twilight: 'Schemerbanden', curves: 'Lijnen voor zonsopkomst en -ondergang', hours: 'Urenraster', months: 'Maandnamen', seasons: 'Zonnewendes en equinoxen', centerYear: 'Jaartal in het midden',
    designsTitle: 'Mijn ontwerpen', designsLead: 'Bewaar een ontwerp om het te hergebruiken — een huisstijl voor cadeaus, of een afgewerkt ontwerp om later opnieuw te printen.',
    presetPh: 'Naam, bv. Ons eerste huis', save: 'Opslaan', includeMoment: 'Plaats, jaar en woorden meenemen', noPresets: 'Nog geen bewaarde ontwerpen.',
    styleOnly: 'Alleen stijl', full: 'Volledig ontwerp', apply: 'Dit ontwerp gebruiken', remove: 'Verwijderen', replaceHint: 'Opslaan onder een bestaande naam vervangt het.', applied: 'Toegepast',
    download: 'Downloaden', loginToDownload: 'Meld je aan of maak een gratis account om je ontwerp zonder voorbeeld-watermerk te downloaden.', watermark: 'VOORBEELD', exportTitle: 'Je ontwerp downloaden', quality: 'Kwaliteit', draft: 'Concept · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF om te printen', png: 'PNG-afbeelding', exporting: 'Bezig…',
    exportNote: 'Printklaar bestand op het exacte papierformaat, tot aan de rand.',
    mockup: 'Voorbeeldlijst', mNone: 'Geen', mBlack: 'Zwart', mOak: 'Eik', mWhite: 'Wit',
    savedLocal: 'Bewaard in deze browser', savedCloud: 'Bewaard in je account', saving: 'Opslaan…', saveFailed: 'Niet opgeslagen',
    statsLine: (a: string, b: string) => `Langste dag ${a} · Kortste ${b}`,
    markLine: (d: string, r: string, s: string) => `${d} · zon op ${r} · zon onder ${s}`,
    noRise: 'geen zonsopkomst', noSet: 'geen zonsondergang',
    footer: (n: number) => `${n} dagen`,
    defaultTitle: 'Een jaar daglicht', loginToSync: 'Meld je aan om te synchroniseren',
  },
}

type Step = keyof typeof STR.en.steps
const STEPS: Step[] = ['moment', 'text', 'style', 'chart', 'designs']

interface Preset { id: string; name: string; thumb?: string; withMoment: boolean; settings: Record<string, unknown> }
const MOMENT_KEYS = ['place', 'lat', 'lon', 'tz', 'year', 'dst', 'mark', 'markOn', 'title', 'subtitle', 'placeLabel', 'showPlace', 'showCoords', 'showStats', 'showMark']
const UI_KEYS = ['presets', 'mockup']

const PREVIEW_PX = 2000
const HOVER_ZOOM = 2.6

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const auth = useAuth()
  const [mockup, setMockup] = useMockup()
  const canDownload = Boolean(auth.user && !auth.needsTerms && !auth.loading)
  const zones = useMemo(() => allTimeZones(), [])
  const thisYear = useMemo(() => new Date().getFullYear(), [])
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Brussels, Belgium', lat: 50.8503, lon: 4.3517, tz: 'Europe/Brussels',
    year: thisYear, dst: true, markOn: true, mark: '06-21',
    title: t.defaultTitle, subtitle: '', placeLabel: '', showPlace: true, showCoords: true, showStats: true, showMark: false,
    layout: 'poster' as DaylightOptions['layout'], frame: false,
    theme: 'midnight', font: 'playfair', colors: {} as Partial<Palette>, glow: true, natural: true,
    ring: 'double' as DaylightOptions['ring'], shape: 'radial' as DaylightOptions['shape'],
    twilight: true, curves: false, hours: true, months: true, seasons: false, centerYear: true,
    paper: 'a3', dpi: 300,
    presets: [] as Preset[],
    mockup: 'black' as Mockup,
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => { loadPosterFonts().then(() => setFontsReady(true)) }, [])

  const [step, setStep] = useState<Step>('moment')
  const [authOpen, setAuthOpen] = useState<false | 'login' | 'download'>(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exporting, setExporting] = useState<'pdf' | 'png' | null>(null)
  const [presetName, setPresetName] = useState('')
  const [withMoment, setWithMoment] = useState(true)
  const [justApplied, setJustApplied] = useState<string | null>(null)
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const previewRef = useRef<HTMLCanvasElement>(null)
  const exportRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const zoomAt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }

  const theme = THEMES[config.theme] ?? THEMES.midnight
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const year = Math.min(2100, Math.max(1900, Math.round(config.year) || thisYear))
  const days = useMemo(() => daylightYear(year, config.lat, config.lon, config.tz, config.dst), [year, config.lat, config.lon, config.tz, config.dst])
  const stats = useMemo(() => yearStats(days), [days])
  const markIndex = useMemo(() => {
    const [m, d] = config.mark.split('-').map(Number)
    if (!m || !d) return null
    const i = Math.round((Date.UTC(year, m - 1, d) - Date.UTC(year, 0, 1)) / 86400000)
    return i >= 0 && i < days.length ? i : null
  }, [config.mark, year, days.length])

  const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
  const fmtDay = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long' }), [locale])
  const fmtFull = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }), [locale])

  const options = useMemo((): DaylightOptions | null => {
    if (!days.length) return null
    const mark = config.markOn && markIndex !== null ? days[markIndex] : null
    return {
      days, seasons: stats.seasons, year, shape: config.shape,
      twilight: config.twilight, curves: config.curves, hours: config.hours, months: config.months, seasonMarks: config.seasons, centerYear: config.centerYear,
      natural: config.natural, highlight: mark ? mark.index : null,
      ring: config.ring, palette: { ...theme.palette, ...config.colors }, font: config.font, glow: config.glow,
      layout: config.layout, frame: config.frame, title: config.title, subtitle: config.subtitle, lang,
      watermark: canDownload ? undefined : `${BRAND.name.toUpperCase()} · ${t.watermark}`,
      lines: [
        config.showPlace ? (config.placeLabel || config.place) : '',
        config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '',
        config.showStats ? t.statsLine(formatLength(stats.longest.length, lang), formatLength(stats.shortest.length, lang)) : '',
        config.showMark && mark ? t.markLine(fmtFull.format(mark.date), mark.rise === null ? t.noRise : formatClock(mark.rise), mark.set === null ? t.noSet : formatClock(mark.set)) : '',
      ],
    }
  }, [config, days, stats, year, markIndex, theme, lang, canDownload, t, fmtFull])

  useEffect(() => {
    if (!options || !previewRef.current) return
    const id = requestAnimationFrame(() => renderDaylight(previewRef.current!, PREVIEW_PX, (PREVIEW_PX * paper.h) / paper.w, options))
    return () => cancelAnimationFrame(id)
  }, [options, paper.w, paper.h, fontsReady])

  useEffect(() => {
    if (step !== 'style' || !options) return
    const id = setTimeout(() => {
      const c = document.createElement('canvas')
      const next: Record<string, string> = {}
      for (const [key, th] of Object.entries(THEMES)) {
        renderDaylight(c, 150, (150 * paper.h) / paper.w, { ...options, palette: th.palette, font: th.font, glow: th.glow, watermark: undefined })
        next[key] = c.toDataURL('image/jpeg', 0.8)
      }
      setThumbs(next)
    }, 250)
    return () => clearTimeout(id)
  }, [step, options, paper.w, paper.h, fontsReady])

  useEffect(() => {
    if (!exportOpen) return
    const close = (e: MouseEvent) => !exportRef.current?.contains(e.target as Node) && setExportOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [exportOpen])

  const exportFile = async (kind: 'pdf' | 'png') => {
    if (!canDownload) { setAuthOpen('download'); return }
    if (!options || options.watermark) return
    setExporting(kind)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const base = `${BRAND.slug}-daylight-${(config.placeLabel || config.place).split(',')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'place'}-${year}`
      if (kind === 'pdf') {
        await downloadVectorPdf({ draw: (c, w, h) => renderDaylight(c, w, h, options), paper, dpi: config.dpi, title: options.title || 'Daylight', fileName: base })
        return
      }
      let pw = (paper.w / 25.4) * config.dpi, ph = (paper.h / 25.4) * config.dpi
      const MAX = 14_000_000
      if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
      const canvas = document.createElement('canvas')
      renderDaylight(canvas, pw, ph, options)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob); a.download = `${base}.png`; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    } finally { setExporting(null) }
  }

  const presets = config.presets
  const savePreset = () => {
    const name = presetName.trim()
    if (!name || !options) return
    const settings: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(config)) if (!UI_KEYS.includes(k) && (withMoment || !MOMENT_KEYS.includes(k))) settings[k] = v
    let thumb: string | undefined
    try {
      const c = document.createElement('canvas')
      renderDaylight(c, 150, (150 * paper.h) / paper.w, { ...options, watermark: undefined })
      thumb = c.toDataURL('image/jpeg', 0.72)
    } catch { /* optional */ }
    const existing = presets.find((p) => p.name.toLowerCase() === name.toLowerCase())
    const preset: Preset = { id: existing?.id ?? Math.random().toString(36).slice(2, 10), name, thumb, withMoment, settings }
    set('presets', existing ? presets.map((p) => (p.id === existing.id ? preset : p)) : [...presets, preset])
    setPresetName('')
  }
  const applyPreset = (p: Preset) => {
    setConfig((c) => ({ ...c, ...(p.settings as Partial<typeof c>), presets: c.presets, mockup: c.mockup }))
    setJustApplied(p.id)
    setTimeout(() => setJustApplied((id) => (id === p.id ? null : id)), 1500)
  }

  const saveState = auth.user
    ? error ? { icon: <Cloud className="size-3.5" />, text: t.saveFailed, cls: 'text-rose-700' }
      : saving ? { icon: <Loader2 className="size-3.5 animate-spin" />, text: t.saving, cls: 'text-muted' }
      : auth.canSave ? { icon: <Check className="size-3.5" />, text: t.savedCloud, cls: 'text-muted' }
      : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }
    : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }

  const stepIndex = STEPS.indexOf(step)
  const palette = options?.palette ?? theme.palette
  const statRows: [string, string][] = [
    [t.longest, `${fmtDay.format(stats.longest.date)} · ${formatLength(stats.longest.length, lang)}`],
    [t.shortest, `${fmtDay.format(stats.shortest.date)} · ${formatLength(stats.shortest.length, lang)}`],
    [t.earliest, stats.earliestRise ? `${fmtDay.format(stats.earliestRise.date)} · ${formatClock(stats.earliestRise.rise!)}` : t.none],
    [t.latest, stats.latestSet ? `${fmtDay.format(stats.latestSet.date)} · ${formatClock(stats.latestSet.set!)}` : t.none],
  ]
  const markDay = markIndex !== null ? days[markIndex] : null

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line bg-paper/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
        <BrandMark current={APP_ID} />
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <span className={`hidden items-center gap-1.5 text-xs 2xl:flex ${saveState.cls}`}>{saveState.icon}{saveState.text}</span>
          <LanguageSwitch />
          <AccountMenu onLogin={() => setAuthOpen('login')} />
          <CartButton hideOnPhone />
          <div ref={exportRef} className="relative">
            <button type="button" onClick={() => (canDownload ? setExportOpen(!exportOpen) : setAuthOpen('download'))} disabled={!options || auth.loading} className="btn-ghost hidden px-4 md:inline-flex" title={t.download}>{canDownload ? <Download className="size-4" /> : <Lock className="size-4" />}<span className="hidden xl:inline">{t.download}</span></button>
            {exportOpen && (
              <div className="absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-5 shadow-2xl">
                <h2 className="font-display text-2xl leading-none">{t.exportTitle}</h2>
                <p className="mt-2 text-xs text-muted">{t.exportNote}</p>
                <div className="mt-4 space-y-3">
                  <Field label={t.format}>
                    <select value={config.paper} onChange={(e) => set('paper', e.target.value)} className="field">
                      {Object.entries(PAPERS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
                    </select>
                  </Field>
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
          <OrderPrint posterId="daylight" label={options?.title ?? ''} pdfTitle={options?.title || 'daylight'} paper={config.paper} setPaper={(v) => set('paper', v)}
            draw={options ? (c, w, h) => renderDaylight(c, w, h, { ...options, watermark: undefined }) : null} ready={!!(options)} design={config as unknown as Record<string, unknown>} />
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="order-2 flex min-h-0 w-full shrink-0 flex-col border-line bg-card lg:order-1 lg:w-[420px] lg:border-r">
          <nav className="flex shrink-0 overflow-x-auto border-b border-line px-2 pt-3 [scrollbar-width:none]">
            {STEPS.map((s, i) => (
              <button key={s} type="button" onClick={() => setStep(s)}
                className={`group relative flex shrink-0 items-baseline gap-1 px-2.5 pb-3 pt-1 text-[13px] font-medium transition ${step === s ? 'text-ink' : 'text-muted hover:text-ink'}`}>
                {s !== 'designs' && <span className="font-display text-xs italic text-brass">{String(i + 1).padStart(2, '0')}</span>}
                {t.steps[s]}
                {s === 'designs' && presets.length > 0 && <span className="rounded-full bg-ink/8 px-1.5 text-[10px] tabular-nums">{presets.length}</span>}
                <span className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full transition ${step === s ? 'bg-ink' : 'bg-transparent'}`} />
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <p className="animate-pulse px-6 py-8 text-sm text-muted">{t.loading}</p> : <>
              {step === 'moment' && (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.momentTitle}</h2>
                    <p className="mt-2 text-sm text-muted">{t.momentLead}</p>
                  </div>
                  <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, placeLabel: '' }))} />
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t.year}><input type="number" min={1900} max={2100} value={config.year} onChange={(e) => e.target.value && set('year', Number(e.target.value))} className="field tabular-nums" /></Field>
                    <Field label={t.zone}>
                      <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field">
                        {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
                      </select>
                    </Field>
                  </div>
                  <Field label={null} hint={t.dstNote}><Switch checked={config.dst} onChange={(v) => set('dst', v)}>{t.dst}</Switch></Field>
                  <div className="rounded-xl border border-line bg-white px-4 py-2">
                    <Switch checked={config.markOn} onChange={(v) => set('markOn', v)}>{t.markDay}</Switch>
                    {config.markOn && (
                      <div className="pb-2 pt-1">
                        <input type="date" aria-label={t.markDate} value={`${year}-${config.mark}`} onChange={(e) => {
                          const v = e.target.value
                          if (/^\d{4}-\d{2}-\d{2}$/.test(v)) setConfig((c) => ({ ...c, mark: v.slice(5), year: Number(v.slice(0, 4)) }))
                        }} className="field" />
                        {markDay && <p className="mt-2 text-xs tabular-nums text-muted">↑ {markDay.rise === null ? '—' : formatClock(markDay.rise)} · ↓ {markDay.set === null ? '—' : formatClock(markDay.set)} · {formatLength(markDay.length, lang)}</p>}
                      </div>
                    )}
                  </div>
                  <ul className="divide-y divide-line rounded-xl border border-line bg-white px-4 text-sm">
                    {statRows.map(([k, v]) => (
                      <li key={k} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="font-medium">{k}</span><span className="text-right tabular-nums text-muted">{v}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {step === 'text' && (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.textTitle}</h2>
                    <p className="mt-2 text-sm text-muted">{t.textLead}</p>
                  </div>
                  <Field label={t.title}><input value={config.title} onChange={(e) => set('title', e.target.value)} maxLength={60} className="field font-display text-lg" /></Field>
                  <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
                  <Field label={t.placeLabel}><AutoText value={config.placeLabel || (config.showPlace ? null : '')} auto={config.place}
                    onChange={(v) => setConfig((c) => ({ ...c, placeLabel: v === null || v === c.place ? '' : v, showPlace: v !== '' }))} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
                    <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
                    <Switch checked={config.showStats} onChange={(v) => set('showStats', v)}>{t.showStats}</Switch>
                    <Switch checked={config.showMark} onChange={(v) => set('showMark', v)}>{t.showMark}</Switch>
                  </div>
                  <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['map', t.mapOnly]]} /></Field>
                  <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
                </Section>
              )}

              {step === 'style' && <>
                <Section>
                  <h2 className="font-display text-3xl leading-none">{t.styleTitle}</h2>
                  <div>
                    <span className="eyebrow">{t.theme}</span>
                    <div className="mt-2 grid grid-cols-4 gap-2.5 sm:grid-cols-7 lg:grid-cols-4">
                      {Object.entries(THEMES).map(([id, th]) => (
                        <button key={id} type="button" onClick={() => setConfig((c) => ({ ...c, theme: id, font: th.font, glow: th.glow, colors: {} }))} className="group text-left">
                          <span className={`block overflow-hidden rounded-md transition ${config.theme === id ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : 'ring-1 ring-line group-hover:ring-ink/40'}`}
                            style={{ aspectRatio: `${paper.w} / ${paper.h}`, background: th.palette.bg }}>
                            {thumbs[id] && <img src={thumbs[id]} alt="" className="block size-full" />}
                          </span>
                          <span className={`mt-1.5 block truncate text-[11px] ${config.theme === id ? 'font-semibold text-ink' : 'text-muted'}`}>{th.name[lang]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Field label={t.font}>
                    <select value={config.font} onChange={(e) => set('font', e.target.value)} className="field">
                      {Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                    </select>
                  </Field>
                  <Field label={t.format}>
                    <select value={config.paper} onChange={(e) => set('paper', e.target.value)} className="field">
                      {Object.entries(PAPERS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
                    </select>
                  </Field>
                  <Field label={t.ring}><Segmented value={config.ring} onChange={(v) => set('ring', v)} options={[['none', t.ringNone], ['thin', t.ringThin], ['double', t.ringDouble], ['ticks', t.ringTicks]]} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.natural} onChange={(v) => set('natural', v)}>{t.natural}</Switch>
                    <Switch checked={config.glow} onChange={(v) => set('glow', v)}>{t.glow}</Switch>
                  </div>
                </Section>
                <Section title={t.colors}>
                  <div className="grid grid-cols-6 gap-2">
                    {([['bg', t.bg], ['sky', t.night], ['star', t.day], ['grid', t.grid], ['ring', t.accent], ['text', t.textColor]] as [keyof Palette, string][]).map(([key, name]) => (
                      <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
                        <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
                          <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                            onChange={(e) => {
                              const v = e.target.value
                              const extra: Partial<Palette> = key === 'text' ? { text: v, label: v } : { [key]: v }
                              // custom night/day colours only show with theme colours
                              setConfig((c) => ({ ...c, natural: key === 'sky' || key === 'star' ? false : c.natural, colors: { ...c.colors, ...extra } }))
                            }} />
                        </span>
                        {name}
                      </label>
                    ))}
                  </div>
                  {Object.keys(config.colors).length > 0 && <button type="button" onClick={() => set('colors', {})} className="text-xs font-medium text-brass hover:text-ink">{t.resetColors}</button>}
                </Section>
              </>}

              {step === 'chart' && (
                <Section>
                  <h2 className="font-display text-3xl leading-none">{t.chartTitle}</h2>
                  <Field label={t.shape} hint={t.shapeNote}><Segmented value={config.shape} onChange={(v) => set('shape', v)} options={[['radial', t.radial], ['chart', t.linear]]} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.twilight} onChange={(v) => set('twilight', v)}>{t.twilight}</Switch>
                    <Switch checked={config.curves} onChange={(v) => set('curves', v)}>{t.curves}</Switch>
                    <Switch checked={config.hours} onChange={(v) => set('hours', v)}>{t.hours}</Switch>
                    <Switch checked={config.months} onChange={(v) => set('months', v)}>{t.months}</Switch>
                    <Switch checked={config.seasons} onChange={(v) => set('seasons', v)}>{t.seasons}</Switch>
                    {config.shape === 'radial' && <Switch checked={config.centerYear} onChange={(v) => set('centerYear', v)}>{t.centerYear}</Switch>}
                  </div>
                </Section>
              )}

              {step === 'designs' && (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.designsTitle}</h2>
                    <p className="mt-2 text-sm text-muted">{t.designsLead}</p>
                  </div>
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); savePreset() }}>
                    <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder={t.presetPh} maxLength={40} className="field min-w-0 flex-1" />
                    <button type="submit" disabled={!presetName.trim() || !options} className="btn-ink"><Bookmark className="size-4" />{t.save}</button>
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
                          <button type="button" onClick={() => set('presets', presets.filter((x) => x.id !== p.id))} title={t.remove} aria-label={t.remove}
                            className="absolute right-1 top-1 rounded-full bg-white/90 p-1.5 text-muted opacity-0 shadow transition hover:text-rose-700 focus:opacity-100 group-hover:opacity-100">
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              )}
            </>}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-6 py-3">
            <LegalLinks />
            {stepIndex < STEPS.length - 1 && (
              <button type="button" onClick={() => setStep(STEPS[stepIndex + 1])} className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-brass">
                {t.next}: {t.steps[STEPS[stepIndex + 1]]}<ArrowRight className="size-4" />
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
                aspectRatio: `${paper.w} / ${paper.h}`, background: palette.bg,
                transform: zoom ? `scale(${HOVER_ZOOM})` : undefined,
                transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : undefined,
              }} />
              {mockup !== 'none' && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .15)' }} />}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-muted">
            <span>{paper.label} · {year} · {t.footer(days.length)}</span>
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
