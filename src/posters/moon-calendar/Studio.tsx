import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, Clock, Cloud, Download, FileDown, HardDrive, ImageDown, LocateFixed, Loader2, Lock, MapPin, Search, Trash2 } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../../auth/AccountUI'
import { useAuth } from '../../auth/auth-context'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { BrandMark } from '../../components/BrandMark'
import { Field, Section, Segmented, Switch } from '../../components/controls'
import { BRAND } from '../../lib/brand'
import { MOCKUP_STYLE, PAPERS, type Mockup } from '../print'
import { moonPhase } from '../star-map/astro'
import { FONTS, THEMES, loadPosterFonts, type Palette } from '../star-map/render'
import { allTimeZones, dms, localTz, wallNow, zonedToUtc } from '../star-map/time'
import { monthPhases, phaseName } from './phases'
import { renderCalendar, type CalendarOptions } from './render'

const APP_ID = 'moon-calendar'

const STR = {
  en: {
    steps: { moment: 'Moment', text: 'Words', style: 'Style', calendar: 'Calendar', designs: 'My designs' },
    next: 'Next', loading: 'Waiting for moonrise…',
    momentTitle: 'Your date', momentLead: 'The day to circle on the calendar. The place sets the time zone and which way the moon is lit.',
    place: 'Place', placePh: 'Search a city or address…', search: 'Search', noResults: 'No places found.', myLocation: 'Use my location',
    lat: 'Latitude', lon: 'Longitude', date: 'Date', time: 'Time', zone: 'Time zone', now: 'Now', tzNote: 'Searching a place sets its time zone.',
    textTitle: 'The words', textLead: 'A title, a dedication and the details of the day.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Emma & Noah', placeLabel: 'Place name',
    showPlace: 'Show place', showDate: 'Show date', showPhase: 'Show phase of the day', showCoords: 'Show coordinates',
    layout: 'Layout', poster: 'With text', calOnly: 'Calendar only', frame: 'Fine border on the poster',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format',
    colors: 'Custom colours', bg: 'Paper', panel: 'Panel', moon: 'Moon', accent: 'Accent', textColor: 'Text', resetColors: 'Reset to theme', glow: 'Moon glow',
    calTitle: 'The calendar', span: 'Span', year: 'Whole year', month: 'One month',
    hero: 'Large moon of the day', highlight: 'Circle the date', phaseLabels: 'Name the main phases', weekStart: 'Weeks start on', monday: 'Monday', sunday: 'Sunday',
    hemisphere: 'Seen from', auto: 'Place', north: 'North', south: 'South', hemiNote: 'South of the equator the moon is lit from the other side.',
    designsTitle: 'My designs', designsLead: 'Save a design to reuse it — a house style for gifts, or a finished poster to reprint later.',
    presetPh: 'Name, e.g. Birth announcement', save: 'Save', includeMoment: 'Include place, date & words', noPresets: 'No saved designs yet.',
    styleOnly: 'Style only', full: 'Full poster', apply: 'Use this design', remove: 'Delete', replaceHint: 'Saving under an existing name replaces it.', applied: 'Applied',
    download: 'Download', loginToDownload: 'Log in or create a free account to download your poster without the preview watermark.', watermark: 'PREVIEW', exportTitle: 'Download your poster', quality: 'Quality', draft: 'Draft · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF for printing', png: 'PNG image', exporting: 'Preparing…',
    exportNote: 'Print-ready file at the exact paper size, edge to edge.',
    mockup: 'Preview frame', mNone: 'None', mBlack: 'Black', mOak: 'Oak', mWhite: 'White',
    savedLocal: 'Saved in this browser', savedCloud: 'Saved to your account', saving: 'Saving…', saveFailed: 'Not saved',
    lit: (p: number) => `${p}% lit`, fullMoons: (n: number) => `${n} full moon${n === 1 ? "" : "s"}`,
    defaultTitle: 'Under this moon', loginToSync: 'Log in to sync',
  },
  nl: {
    steps: { moment: 'Moment', text: 'Woorden', style: 'Stijl', calendar: 'Kalender', designs: 'Mijn ontwerpen' },
    next: 'Volgende', loading: 'Wachten op de maan…',
    momentTitle: 'Jouw datum', momentLead: 'De dag die op de kalender omcirkeld wordt. De plaats bepaalt de tijdzone en aan welke kant de maan verlicht is.',
    place: 'Plaats', placePh: 'Zoek een stad of adres…', search: 'Zoeken', noResults: 'Geen plaatsen gevonden.', myLocation: 'Mijn locatie gebruiken',
    lat: 'Breedtegraad', lon: 'Lengtegraad', date: 'Datum', time: 'Tijd', zone: 'Tijdzone', now: 'Nu', tzNote: 'Een plaats zoeken stelt de tijdzone in.',
    textTitle: 'De woorden', textLead: 'Een titel, een opdracht en de details van de dag.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Emma & Noah', placeLabel: 'Plaatsnaam',
    showPlace: 'Plaats tonen', showDate: 'Datum tonen', showPhase: 'Maanfase van de dag tonen', showCoords: 'Coördinaten tonen',
    layout: 'Opmaak', poster: 'Met tekst', calOnly: 'Alleen kalender', frame: 'Fijne rand op de poster',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat',
    colors: 'Eigen kleuren', bg: 'Papier', panel: 'Vlak', moon: 'Maan', accent: 'Accent', textColor: 'Tekst', resetColors: 'Terug naar thema', glow: 'Maangloed',
    calTitle: 'De kalender', span: 'Periode', year: 'Heel het jaar', month: 'Eén maand',
    hero: 'Grote maan van de dag', highlight: 'Datum omcirkelen', phaseLabels: 'Hoofdfasen benoemen', weekStart: 'Week begint op', monday: 'Maandag', sunday: 'Zondag',
    hemisphere: 'Gezien vanaf', auto: 'Plaats', north: 'Noord', south: 'Zuid', hemiNote: 'Ten zuiden van de evenaar is de maan aan de andere kant verlicht.',
    designsTitle: 'Mijn ontwerpen', designsLead: 'Bewaar een ontwerp om het te hergebruiken — een huisstijl voor cadeaus, of een afgewerkte poster om later opnieuw te printen.',
    presetPh: 'Naam, bv. Geboortekaartje', save: 'Opslaan', includeMoment: 'Plaats, datum en woorden meenemen', noPresets: 'Nog geen bewaarde ontwerpen.',
    styleOnly: 'Alleen stijl', full: 'Volledige poster', apply: 'Dit ontwerp gebruiken', remove: 'Verwijderen', replaceHint: 'Opslaan onder een bestaande naam vervangt het.', applied: 'Toegepast',
    download: 'Downloaden', loginToDownload: 'Meld je aan of maak een gratis account om je poster zonder voorbeeld-watermerk te downloaden.', watermark: 'VOORBEELD', exportTitle: 'Je poster downloaden', quality: 'Kwaliteit', draft: 'Concept · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF om te printen', png: 'PNG-afbeelding', exporting: 'Bezig…',
    exportNote: 'Printklaar bestand op het exacte papierformaat, tot aan de rand.',
    mockup: 'Voorbeeldlijst', mNone: 'Geen', mBlack: 'Zwart', mOak: 'Eik', mWhite: 'Wit',
    savedLocal: 'Bewaard in deze browser', savedCloud: 'Bewaard in je account', saving: 'Opslaan…', saveFailed: 'Niet opgeslagen',
    lit: (p: number) => `${p}% verlicht`, fullMoons: (n: number) => `${n} volle ${n === 1 ? "maan" : "manen"}`,
    defaultTitle: 'Onder deze maan', loginToSync: 'Meld je aan om te synchroniseren',
  },
}

type Step = keyof typeof STR.en.steps
const STEPS: Step[] = ['moment', 'text', 'style', 'calendar', 'designs']

interface Preset { id: string; name: string; thumb?: string; withMoment: boolean; settings: Record<string, unknown> }
const MOMENT_KEYS = ['place', 'lat', 'lon', 'tz', 'date', 'time', 'title', 'subtitle', 'placeLabel', 'showPlace', 'showDate', 'showPhase', 'showCoords']
const UI_KEYS = ['presets', 'mockup']

interface GeoResult { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string }

const PREVIEW_PX = 2000
const HOVER_ZOOM = 2.6

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const auth = useAuth()
  const canDownload = Boolean(auth.user && !auth.needsTerms && !auth.loading)
  const zones = useMemo(() => allTimeZones(), [])
  const initial = useMemo(() => wallNow('Europe/Brussels'), [])
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Brussels, Belgium', lat: 50.8503, lon: 4.3517, tz: 'Europe/Brussels',
    date: initial.date, time: '21:00',
    title: t.defaultTitle, subtitle: '', placeLabel: '', showPlace: true, showDate: true, showPhase: true, showCoords: false,
    layout: 'poster' as CalendarOptions['layout'], frame: false,
    theme: 'midnight', font: 'playfair', colors: {} as Partial<Palette>, glow: true,
    span: 'year' as CalendarOptions['span'], hero: true, highlight: true, phaseLabels: true, weekStart: 1 as CalendarOptions['weekStart'],
    hemisphere: 'auto' as 'auto' | 'north' | 'south',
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
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<GeoResult[] | null>(null)
  const [searching, setSearching] = useState(false)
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
  const [year, month, day] = config.date.split('-').map(Number)
  const instant = useMemo(() => zonedToUtc(`${config.date}T${config.time}`, config.tz), [config.date, config.time, config.tz])

  /** Phases for all twelve months of the year in view (cheap: a few hundred evaluations). */
  const months = useMemo(() => (Number.isFinite(year) ? Array.from({ length: 12 }, (_, i) => monthPhases(year, i + 1, config.tz)) : []), [year, config.tz])
  const today = months[month - 1]?.[day - 1]

  const options = useMemo((): CalendarOptions | null => {
    if (!Number.isFinite(instant) || !today) return null
    const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
    const dateText = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(Date.UTC(year, month - 1, day))
    const hero = moonPhase(instant)
    return {
      span: config.span, year, month, months,
      highlight: config.highlight ? { month, day } : null,
      hero: config.hero ? hero : null,
      south: config.hemisphere === 'south' || (config.hemisphere === 'auto' && config.lat < 0),
      weekStart: config.weekStart, phaseLabels: config.phaseLabels,
      palette: { ...theme.palette, ...config.colors }, font: config.font, glow: config.glow,
      layout: config.layout, frame: config.frame, title: config.title, subtitle: config.subtitle, lang,
      watermark: canDownload ? undefined : `${BRAND.name.toUpperCase()} · ${t.watermark}`,
      lines: [
        config.showPlace ? (config.placeLabel || config.place) : '',
        config.showDate ? dateText : '',
        config.showPhase ? `${phaseName(today, lang)} · ${t.lit(Math.round(hero.illumination * 100))}` : '',
        config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '',
      ],
    }
  }, [config, instant, today, months, year, month, day, theme, lang, canDownload, t])

  useEffect(() => {
    if (!options || !previewRef.current) return
    const id = requestAnimationFrame(() => renderCalendar(previewRef.current!, PREVIEW_PX, (PREVIEW_PX * paper.h) / paper.w, options))
    return () => cancelAnimationFrame(id)
  }, [options, paper.w, paper.h, fontsReady])

  useEffect(() => {
    if (step !== 'style' || !options) return
    const id = setTimeout(() => {
      const c = document.createElement('canvas')
      const next: Record<string, string> = {}
      for (const [key, th] of Object.entries(THEMES)) {
        renderCalendar(c, 150, (150 * paper.h) / paper.w, { ...options, palette: th.palette, font: th.font, glow: th.glow, watermark: undefined })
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

  const fullMoons = useMemo(() => {
    const list = config.span === 'year' ? months.flat() : months[month - 1] ?? []
    return list.filter((d) => d.principal === 2).length
  }, [months, month, config.span])

  const search = async () => {
    if (!query.trim()) return
    setSearching(true)
    try {
      const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
      url.search = new URLSearchParams({ name: query.trim(), count: '6', language: lang, format: 'json' }).toString()
      const json = await (await fetch(url)).json()
      setResults(json.results ?? [])
    } catch { setResults([]) } finally { setSearching(false) }
  }
  const pick = (r: GeoResult) => {
    setConfig((c) => ({ ...c, place: [r.name, r.country].filter(Boolean).join(', '), placeLabel: '', lat: r.latitude, lon: r.longitude, tz: r.timezone && zones.includes(r.timezone) ? r.timezone : c.tz }))
    setResults(null); setQuery('')
  }
  const locate = () => navigator.geolocation?.getCurrentPosition((pos) =>
    setConfig((c) => ({ ...c, place: t.myLocation, lat: Number(pos.coords.latitude.toFixed(4)), lon: Number(pos.coords.longitude.toFixed(4)), tz: localTz() })))

  const exportFile = async (kind: 'pdf' | 'png') => {
    if (!canDownload) { setAuthOpen('download'); return }
    if (!options || options.watermark) return
    setExporting(kind)
    try {
      await new Promise((r) => setTimeout(r, 30))
      let pw = (paper.w / 25.4) * config.dpi, ph = (paper.h / 25.4) * config.dpi
      const MAX = 14_000_000
      if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
      const canvas = document.createElement('canvas')
      renderCalendar(canvas, pw, ph, options)
      const base = `${BRAND.slug}-moon-calendar-${config.span === 'year' ? year : config.date.slice(0, 7)}`
      if (kind === 'png') {
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
        if (!blob) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob); a.download = `${base}.png`; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      } else {
        const { jsPDF } = await import('jspdf')
        const doc = new jsPDF({ unit: 'mm', format: [paper.w, paper.h], orientation: paper.w > paper.h ? 'landscape' : 'portrait', compress: true })
        doc.setProperties({ title: options.title || 'Moon calendar', creator: BRAND.name })
        doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, paper.w, paper.h, undefined, 'FAST')
        doc.save(`${base}.pdf`)
      }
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
      renderCalendar(c, 150, (150 * paper.h) / paper.w, { ...options, watermark: undefined })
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

  const tzOffset = Number.isFinite(instant)
    ? new Intl.DateTimeFormat('en-US', { timeZone: config.tz, timeZoneName: 'shortOffset' }).formatToParts(instant).find((p) => p.type === 'timeZoneName')?.value ?? ''
    : ''

  const saveState = auth.user
    ? error ? { icon: <Cloud className="size-3.5" />, text: t.saveFailed, cls: 'text-rose-700' }
      : saving ? { icon: <Loader2 className="size-3.5 animate-spin" />, text: t.saving, cls: 'text-muted' }
      : auth.canSave ? { icon: <Check className="size-3.5" />, text: t.savedCloud, cls: 'text-muted' }
      : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }
    : { icon: <HardDrive className="size-3.5" />, text: t.savedLocal, cls: 'text-muted' }

  const stepIndex = STEPS.indexOf(step)
  const palette = options?.palette ?? theme.palette

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6">
        <BrandMark current={APP_ID} />
        <div className="flex items-center gap-2 sm:gap-3">
          <span className={`hidden items-center gap-1.5 text-xs lg:flex ${saveState.cls}`}>{saveState.icon}{saveState.text}</span>
          <LanguageSwitch />
          <AccountMenu onLogin={() => setAuthOpen('login')} />
          <div ref={exportRef} className="relative">
            <button type="button" onClick={() => (canDownload ? setExportOpen(!exportOpen) : setAuthOpen('download'))} disabled={!options || auth.loading} className="btn-ink">{canDownload ? <Download className="size-4" /> : <Lock className="size-4" />}<span className="hidden sm:inline">{t.download}</span></button>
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
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t.date}><input type="date" value={config.date} onChange={(e) => e.target.value && set('date', e.target.value)} className="field" /></Field>
                    <Field label={t.time}>
                      <div className="flex gap-2">
                        <input type="time" value={config.time} onChange={(e) => e.target.value && set('time', e.target.value)} className="field min-w-0 flex-1" />
                        <button type="button" onClick={() => setConfig((c) => ({ ...c, ...wallNow(c.tz) }))} title={t.now} className="btn-ghost px-3 text-xs"><Clock className="size-3.5" /></button>
                      </div>
                    </Field>
                  </div>
                  {today && options?.hero && (
                    <p className="text-sm text-muted"><span className="font-medium text-ink">{phaseName(today, lang)}</span> · {t.lit(Math.round(options.hero.illumination * 100))}</p>
                  )}
                  <div>
                    <span className="eyebrow">{t.place}</span>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm"><MapPin className="size-4 text-brass" /><span className="font-medium">{config.place}</span>
                      <span className="text-xs text-muted">{config.lat.toFixed(3)}°, {config.lon.toFixed(3)}°</span></p>
                    <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void search() }}>
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.placePh} className="field min-w-0 flex-1" />
                      <button type="submit" disabled={searching || !query.trim()} aria-label={t.search} className="btn-ink px-3.5">
                        {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                      </button>
                      <button type="button" onClick={locate} title={t.myLocation} aria-label={t.myLocation} className="btn-ghost px-3"><LocateFixed className="size-4" /></button>
                    </form>
                    {results && (
                      <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-white">
                        {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">{t.noResults}</li>}
                        {results.map((r) => (
                          <li key={r.id} className="border-b border-line last:border-0">
                            <button type="button" onClick={() => pick(r)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-paper">
                              <span className="font-medium">{r.name}</span><span className="text-muted">{[r.admin1, r.country].filter(Boolean).length ? ' · ' + [r.admin1, r.country].filter(Boolean).join(', ') : ''}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <Field label={t.zone} hint={t.tzNote}>
                    <div className="flex items-center gap-2">
                      <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field min-w-0 flex-1">
                        {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
                      </select>
                      <span className="shrink-0 text-xs tabular-nums text-muted">{tzOffset}</span>
                    </div>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t.lat}><input type="number" step="0.0001" min={-90} max={90} value={config.lat} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && Math.abs(v) <= 90) set('lat', v) }} className="field" /></Field>
                    <Field label={t.lon}><input type="number" step="0.0001" min={-180} max={180} value={config.lon} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && Math.abs(v) <= 180) set('lon', v) }} className="field" /></Field>
                  </div>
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
                  <Field label={t.placeLabel}><input value={config.placeLabel} onChange={(e) => set('placeLabel', e.target.value)} placeholder={config.place} maxLength={80} className="field" /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
                    <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
                    <Switch checked={config.showPhase} onChange={(v) => set('showPhase', v)}>{t.showPhase}</Switch>
                    <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
                  </div>
                  <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['calendar', t.calOnly]]} /></Field>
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
                  <Switch checked={config.glow} onChange={(v) => set('glow', v)}>{t.glow}</Switch>
                </Section>
                <Section title={t.colors}>
                  <div className="grid grid-cols-5 gap-2.5">
                    {([['bg', t.bg], ['sky', t.panel], ['star', t.moon], ['ring', t.accent], ['text', t.textColor]] as [keyof Palette, string][]).map(([key, name]) => (
                      <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
                        <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
                          <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                            onChange={(e) => {
                              const v = e.target.value
                              const extra: Partial<Palette> = key === 'sky' ? { sky: v } : key === 'ring' ? { ring: v, line: v } : key === 'text' ? { text: v, label: v } : { [key]: v }
                              setConfig((c) => ({ ...c, colors: { ...c.colors, ...extra } }))
                            }} />
                        </span>
                        {name}
                      </label>
                    ))}
                  </div>
                  {Object.keys(config.colors).length > 0 && <button type="button" onClick={() => set('colors', {})} className="text-xs font-medium text-brass hover:text-ink">{t.resetColors}</button>}
                </Section>
              </>}

              {step === 'calendar' && (
                <Section>
                  <h2 className="font-display text-3xl leading-none">{t.calTitle}</h2>
                  <Field label={t.span}><Segmented value={config.span} onChange={(v) => set('span', v)} options={[['year', t.year], ['month', t.month]]} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.hero} onChange={(v) => set('hero', v)}>{t.hero}</Switch>
                    <Switch checked={config.highlight} onChange={(v) => set('highlight', v)}>{t.highlight}</Switch>
                    {config.span === 'month' && <Switch checked={config.phaseLabels} onChange={(v) => set('phaseLabels', v)}>{t.phaseLabels}</Switch>}
                  </div>
                  {config.span === 'month' && (
                    <Field label={t.weekStart}><Segmented value={config.weekStart} onChange={(v) => set('weekStart', v)} options={[[1, t.monday], [7, t.sunday]]} /></Field>
                  )}
                  <Field label={t.hemisphere} hint={t.hemiNote}>
                    <Segmented value={config.hemisphere} onChange={(v) => set('hemisphere', v)} options={[['auto', t.auto], ['north', t.north], ['south', t.south]]} />
                  </Field>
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
            ...MOCKUP_STYLE[config.mockup],
            width: `min(100%, calc((min(100vh, 1400px) - 11.5rem) * ${paper.w / paper.h}))`,
            maxWidth: paper.w >= paper.h ? '900px' : '820px',
          }}>
            <div className="relative cursor-zoom-in overflow-hidden" onPointerMove={zoomAt} onPointerEnter={zoomAt} onPointerLeave={() => setZoom(null)}>
              <canvas ref={previewRef} className="block h-auto w-full transition-transform duration-200 ease-out" style={{
                aspectRatio: `${paper.w} / ${paper.h}`, background: palette.bg,
                transform: zoom ? `scale(${HOVER_ZOOM})` : undefined,
                transformOrigin: zoom ? `${zoom.x}% ${zoom.y}%` : undefined,
              }} />
              {config.mockup !== 'none' && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .15)' }} />}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-muted">
            <span>{paper.label} · {t.fullMoons(fullMoons)}</span>
            <div className="flex items-center gap-2">
              <span className="eyebrow hidden sm:inline">{t.mockup}</span>
              {(['none', 'black', 'oak', 'white'] as Mockup[]).map((m) => (
                <button key={m} type="button" onClick={() => set('mockup', m)} title={{ none: t.mNone, black: t.mBlack, oak: t.mOak, white: t.mWhite }[m]}
                  className={`size-6 rounded-full transition ${config.mockup === m ? 'ring-2 ring-ink ring-offset-2 ring-offset-stage' : 'ring-1 ring-black/15 hover:ring-ink/50'}`}
                  style={m === 'none' ? { background: 'repeating-linear-gradient(45deg,#fff 0 3px,#ddd 3px 6px)' } : MOCKUP_STYLE[m]} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <p className="sr-only">Places: Open-Meteo</p>
      {authOpen && <AuthDialog reason={authOpen === 'download' ? t.loginToDownload : undefined} onClose={() => setAuthOpen(false)} />}
      {auth.needsTerms && <TermsDialog />}
    </div>
  )
}
