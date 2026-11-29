import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, ChevronLeft, ChevronRight, Cloud, Download, FileDown, HardDrive, ImageDown, Loader2, Lock, Trash2 } from 'lucide-react'
import { AccountMenu, AuthDialog, LanguageSwitch, LegalLinks, TermsDialog } from '../../auth/AccountUI'
import { useAuth } from '../../auth/auth-context'
import { useMockup } from '../../hooks/useMockup'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { BrandMark } from '../../components/BrandMark'
import { CartButton, OrderPrint } from '../../shop/ui'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { BRAND } from '../../lib/brand'
import { downloadVectorPdf } from '../shared/vectorPdf'
import { MOCKUP_STYLE, PAPERS, type Mockup } from '../print'
import { moonPosition } from '../star-map/astro'
import { FONTS, THEMES, loadPosterFonts, renderPoster, type MapOptions, type Palette, type SkyData } from '../star-map/render'
import { allTimeZones, dms } from '../star-map/time'
import { SHOWERS, findEclipses, localEclipse, lunarCircumstances, showerNight, type Eclipse, type LocalEclipse, type LunarKind, type SolarKind } from './ephemeris'
import { eclipseFrame, eventOverlay, type EventDrawing } from './render'

const APP_ID = 'sky-event'

type Kind = 'solar' | 'lunar' | 'meteor'

const STR = {
  en: {
    steps: { moment: 'Event', text: 'Words', style: 'Style', sky: 'Sky', designs: 'My designs' },
    next: 'Next', loading: 'Watching the sky…',
    momentTitle: 'Your sky event', momentLead: 'An eclipse or a meteor shower, drawn on the sky as it looked from your place.',
    kind: 'Event', solar: 'Solar eclipse', lunar: 'Lunar eclipse', meteor: 'Meteor shower',
    zone: 'Time zone', showAll: 'Also list eclipses not visible from here', noEclipses: 'No eclipses visible from here in these years.',
    notVisible: 'not visible from here', covered: (p: number) => `${p}% covered`, mag: (m: string) => `magnitude ${m}`, high: (a: number) => (a < 1 ? 'on the horizon' : `${a}° high`),
    shower: 'Shower', year: 'Year', peak: 'Peak', bestTime: 'Best moment from here', rate: 'Meteors an hour', moonLight: 'Moonlight', radiantHigh: 'Radiant height',
    perHour: (n: number) => `about ${n}`, moonLit: (p: number, up: boolean) => `${p}% lit · ${up ? 'up' : 'down'}`, parent: 'From comet / asteroid',
    moment: 'Moment', momentHint: 'Slide through the event. The design shows the sky at this moment.', reset: 'Back to the best moment',
    textTitle: 'The words', textLead: 'A title, a dedication and the details of the event. The title follows the event until you change it; an emptied field is left off the design.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Emma & Noah', placeLabel: 'Place name',
    showPlace: 'Show place', showDate: 'Show date & time', showDetail: 'Show what was seen', showCoords: 'Show coordinates',
    layout: 'Layout', poster: 'With text', mapOnly: 'Map only', frame: 'Fine border around the design',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', ring: 'Map ring', ringNone: 'None', ringThin: 'Thin', ringDouble: 'Double', ringTicks: 'Ticks',
    format: 'Format', colors: 'Custom colours', bg: 'Paper', skyC: 'Sky', stars: 'Stars', lines: 'Lines', textColor: 'Text', resetColors: 'Reset to theme',
    skyTitle: 'The sky', eventTitle: 'The event', natural: 'Sun and Moon in natural colours', sequence: 'Phases along the path', track: 'Path across the sky', eclipseScale: 'Eclipse size',
    streaks: 'Meteors drawn', markRadiant: 'Mark the radiant',
    constellations: 'Constellation lines', constellationNames: 'Constellation names', starNames: 'Star names', planets: 'Planets', moon: 'Moon',
    milkyWay: 'Milky Way', grid: 'Coordinate grid', compass: 'Compass points', starColors: 'True star colours', glow: 'Soft glow',
    magLimit: 'Faintest stars', starScale: 'Star size', projection: 'Projection', equidistant: 'Classic', stereographic: 'Stereographic',
    designsTitle: 'My designs', designsLead: 'Save a design to reuse it — a house style for gifts, or a finished design to reprint later.',
    presetPh: 'Name, e.g. Eclipse 2026', save: 'Save', includeMoment: 'Include place, event & words', noPresets: 'No saved designs yet.',
    styleOnly: 'Style only', full: 'Full design', apply: 'Use this design', remove: 'Delete', replaceHint: 'Saving under an existing name replaces it.', applied: 'Applied',
    download: 'Download', loginToDownload: 'Log in or create a free account to download your design without the preview watermark.', watermark: 'PREVIEW', exportTitle: 'Download your design', quality: 'Quality', draft: 'Draft · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF for printing', png: 'PNG image', exporting: 'Preparing…',
    exportNote: 'Print-ready file at the exact paper size, edge to edge.',
    mockup: 'Preview frame', mNone: 'None', mBlack: 'Black', mOak: 'Oak', mWhite: 'White',
    savedLocal: 'Saved in this browser', savedCloud: 'Saved to your account', saving: 'Saving…', saveFailed: 'Not saved', loginToSync: 'Log in to sync',
    solarKinds: { total: 'Total solar eclipse', annular: 'Annular solar eclipse', partial: 'Partial solar eclipse' } as Record<SolarKind, string>,
    lunarKinds: { total: 'Total lunar eclipse', partial: 'Partial lunar eclipse', penumbral: 'Penumbral lunar eclipse' } as Record<LunarKind, string>,
    seenSolar: (k: string, p: number) => `${k} · ${p}% of the Sun covered`,
    seenLunar: (k: string, m: string) => `${k} · magnitude ${m}`,
    seenMeteor: (n: string, r: number) => `${n} · up to ${r} meteors an hour`,
    belowHorizon: 'Below the horizon at this moment',
  },
  nl: {
    steps: { moment: 'Gebeurtenis', text: 'Woorden', style: 'Stijl', sky: 'Hemel', designs: 'Mijn ontwerpen' },
    next: 'Volgende', loading: 'Naar de hemel kijken…',
    momentTitle: 'Jouw hemelgebeurtenis', momentLead: 'Een verduistering of een meteorenregen, getekend op de hemel zoals die er vanaf jouw plek uitzag.',
    kind: 'Verduistering of meteorenregen', solar: 'Zon', lunar: 'Maan', meteor: 'Meteoren',
    zone: 'Tijdzone', showAll: 'Ook verduisteringen tonen die hier niet zichtbaar zijn', noEclipses: 'Geen verduisteringen zichtbaar vanaf hier in deze jaren.',
    notVisible: 'niet zichtbaar vanaf hier', covered: (p: number) => `${p}% bedekt`, mag: (m: string) => `magnitude ${m}`, high: (a: number) => (a < 1 ? 'aan de horizon' : `${a}° hoog`),
    shower: 'Zwerm', year: 'Jaar', peak: 'Piek', bestTime: 'Beste moment vanaf hier', rate: 'Meteoren per uur', moonLight: 'Maanlicht', radiantHigh: 'Hoogte radiant',
    perHour: (n: number) => `ongeveer ${n}`, moonLit: (p: number, up: boolean) => `${p}% verlicht · ${up ? 'op' : 'onder'}`, parent: 'Van komeet / planetoïde',
    moment: 'Moment', momentHint: 'Schuif door de gebeurtenis. Het ontwerp toont de hemel op dit moment.', reset: 'Terug naar het beste moment',
    textTitle: 'De woorden', textLead: 'Een titel, een opdracht en de details van de gebeurtenis. De titel volgt de gebeurtenis tot je hem aanpast; een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Emma & Noah', placeLabel: 'Plaatsnaam',
    showPlace: 'Plaats tonen', showDate: 'Datum en tijd tonen', showDetail: 'Tonen wat er te zien was', showCoords: 'Coördinaten tonen',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen kaart', frame: 'Fijne rand rond het ontwerp',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', ring: 'Kaartrand', ringNone: 'Geen', ringThin: 'Dun', ringDouble: 'Dubbel', ringTicks: 'Streepjes',
    format: 'Formaat', colors: 'Eigen kleuren', bg: 'Papier', skyC: 'Hemel', stars: 'Sterren', lines: 'Lijnen', textColor: 'Tekst', resetColors: 'Terug naar thema',
    skyTitle: 'De hemel', eventTitle: 'De gebeurtenis', natural: 'Zon en maan in natuurlijke kleuren', sequence: 'Fasen langs de baan', track: 'Baan langs de hemel', eclipseScale: 'Grootte verduistering',
    streaks: 'Getekende meteoren', markRadiant: 'Radiant aanduiden',
    constellations: 'Sterrenbeeldlijnen', constellationNames: 'Namen sterrenbeelden', starNames: 'Sternamen', planets: 'Planeten', moon: 'Maan',
    milkyWay: 'Melkweg', grid: 'Coördinatenraster', compass: 'Windrichtingen', starColors: 'Echte sterkleuren', glow: 'Zachte gloed',
    magLimit: 'Zwakste sterren', starScale: 'Stergrootte', projection: 'Projectie', equidistant: 'Klassiek', stereographic: 'Stereografisch',
    designsTitle: 'Mijn ontwerpen', designsLead: 'Bewaar een ontwerp om het te hergebruiken — een huisstijl voor cadeaus, of een afgewerkt ontwerp om later opnieuw te printen.',
    presetPh: 'Naam, bv. Verduistering 2026', save: 'Opslaan', includeMoment: 'Plaats, gebeurtenis en woorden meenemen', noPresets: 'Nog geen bewaarde ontwerpen.',
    styleOnly: 'Alleen stijl', full: 'Volledig ontwerp', apply: 'Dit ontwerp gebruiken', remove: 'Verwijderen', replaceHint: 'Opslaan onder een bestaande naam vervangt het.', applied: 'Toegepast',
    download: 'Downloaden', loginToDownload: 'Meld je aan of maak een gratis account om je ontwerp zonder voorbeeld-watermerk te downloaden.', watermark: 'VOORBEELD', exportTitle: 'Je ontwerp downloaden', quality: 'Kwaliteit', draft: 'Concept · 150 dpi', print: 'Print · 300 dpi', pdf: 'PDF om te printen', png: 'PNG-afbeelding', exporting: 'Bezig…',
    exportNote: 'Printklaar bestand op het exacte papierformaat, tot aan de rand.',
    mockup: 'Voorbeeldlijst', mNone: 'Geen', mBlack: 'Zwart', mOak: 'Eik', mWhite: 'Wit',
    savedLocal: 'Bewaard in deze browser', savedCloud: 'Bewaard in je account', saving: 'Opslaan…', saveFailed: 'Niet opgeslagen', loginToSync: 'Meld je aan om te synchroniseren',
    solarKinds: { total: 'Totale zonsverduistering', annular: 'Ringvormige zonsverduistering', partial: 'Gedeeltelijke zonsverduistering' } as Record<SolarKind, string>,
    lunarKinds: { total: 'Totale maansverduistering', partial: 'Gedeeltelijke maansverduistering', penumbral: 'Bijschaduwverduistering van de maan' } as Record<LunarKind, string>,
    seenSolar: (k: string, p: number) => `${k} · ${p}% van de zon bedekt`,
    seenLunar: (k: string, m: string) => `${k} · magnitude ${m}`,
    seenMeteor: (n: string, r: number) => `${n} · tot ${r} meteoren per uur`,
    belowHorizon: 'Op dit moment onder de horizon',
  },
}

type Step = keyof typeof STR.en.steps
const STEPS: Step[] = ['moment', 'text', 'style', 'sky', 'designs']

interface Preset { id: string; name: string; thumb?: string; withMoment: boolean; settings: Record<string, unknown> }
const MOMENT_KEYS = ['place', 'lat', 'lon', 'tz', 'kind', 'decade', 'eclipseId', 'shower', 'showerYear', 'shift', 'titleText', 'subtitle', 'placeLabel', 'showPlace', 'showDate', 'showDetail', 'showCoords']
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
  const [now] = useState(() => Date.now())
  const thisYear = useMemo(() => new Date(now).getFullYear(), [now])
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Brussels, Belgium', lat: 50.8503, lon: 4.3517, tz: 'Europe/Brussels',
    kind: 'solar' as Kind, decade: Math.floor(thisYear / 10) * 10, eclipseId: '', showAll: false,
    shower: 'perseids', showerYear: thisYear, shift: 0,
    titleText: null as string | null, subtitle: '', placeLabel: '', showPlace: true, showDate: true, showDetail: true, showCoords: false,
    layout: 'poster' as MapOptions['layout'], frame: false,
    theme: 'midnight', font: 'playfair', colors: {} as Partial<Palette>,
    ring: 'double' as MapOptions['ring'], projection: 'equidistant' as MapOptions['projection'],
    constellations: true, constellationNames: false, starNames: false, planets: true, moon: true, milkyWay: true,
    grid: false, compass: true, starColors: false, glow: true,
    magLimit: 5.5, starScale: 1,
    natural: true, sequence: true, track: true, eclipseScale: 1, streaks: 40, markRadiant: true,
    paper: 'a3', dpi: 300,
    presets: [] as Preset[],
    mockup: 'black' as Mockup,
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const [data, setData] = useState<SkyData | null>(null)
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => {
    import('../star-map/sky-data.json').then((m) => setData(m.default as unknown as SkyData))
    loadPosterFonts().then(() => setFontsReady(true))
  }, [])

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
  const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
  const fmtDate = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: config.tz, day: 'numeric', month: 'long', year: 'numeric' }), [locale, config.tz])
  const fmtShort = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: config.tz, day: 'numeric', month: 'short', year: 'numeric' }), [locale, config.tz])
  const fmtTime = useMemo(() => new Intl.DateTimeFormat(locale, { timeZone: config.tz, hour: '2-digit', minute: '2-digit', hour12: false }), [locale, config.tz])

  // ---- the event
  const decade = Math.min(2090, Math.max(1950, Math.floor(config.decade / 10) * 10))
  const eclipses = useMemo(() => (config.kind === 'meteor' ? [] : findEclipses(decade, decade + 9)), [config.kind, decade])
  const localList = useMemo(() => eclipses.filter((e) => e.body === config.kind)
    .map((e) => ({ e, local: localEclipse(e, config.lat, config.lon) }))
    .filter((x): x is { e: Eclipse; local: LocalEclipse } => x.local !== null && (config.showAll || x.local.visible)),
  [eclipses, config.kind, config.lat, config.lon, config.showAll])
  const selected = useMemo(() => localList.find((x) => x.e.id === config.eclipseId)
    ?? localList.find((x) => x.e.peak > now) ?? localList[localList.length - 1] ?? null, [localList, config.eclipseId, now])

  const shower = SHOWERS.find((s) => s.id === config.shower) ?? SHOWERS[4]
  const showerYear = Math.min(2100, Math.max(1900, Math.round(config.showerYear) || thisYear))
  const night = useMemo(() => (config.kind === 'meteor' ? showerNight(shower, showerYear, config.lat, config.lon, moonPosition) : null), [config.kind, shower, showerYear, config.lat, config.lon])

  /** best moment and the span the "moment" slider may move through */
  const span = useMemo(() => {
    if (config.kind === 'meteor' && night) return { base: night.best, from: night.from, to: night.to }
    if (selected) {
      let { start: from, end: to } = selected.local
      if (selected.e.body === 'lunar' && selected.e.kind !== 'penumbral') {
        // the umbral phase is the part worth sliding through
        const umbral: number[] = []
        for (let ms = from; ms <= to; ms += 120000) if (lunarCircumstances(ms).umbralMag > 0) umbral.push(ms)
        if (umbral.length) { from = umbral[0]; to = umbral[umbral.length - 1] }
      }
      return { base: selected.local.best, from, to }
    }
    return null
  }, [config.kind, night, selected])
  const moment = span ? Math.min(span.to, Math.max(span.from, span.base + config.shift * 60000)) : NaN

  const drawing = useMemo((): EventDrawing | null => {
    if (!span || !Number.isFinite(moment)) return null
    const palette = { ...theme.palette, ...config.colors }
    if (config.kind === 'meteor') {
      return { kind: 'meteor', palette, natural: config.natural, scale: 1, streaks: config.streaks, markRadiant: config.markRadiant,
        radiant: { ra: shower.ra, dec: shower.dec, label: shower.name[lang] } }
    }
    const body = config.kind
    const sequence = config.sequence ? Array.from({ length: 7 }, (_, i) => eclipseFrame(body, span.from + ((span.to - span.from) * i) / 6, config.lat, config.lon)) : undefined
    const track: [number, number][] = []
    if (config.track) for (let ms = span.from; ms <= span.to; ms += 3 * 60000) { const f = eclipseFrame(body, ms, config.lat, config.lon); track.push([f.alt, f.az]) }
    return { kind: body, palette, natural: config.natural, scale: config.eclipseScale, streaks: 0, markRadiant: false,
      main: eclipseFrame(body, moment, config.lat, config.lon), sequence, track }
  }, [span, moment, config.kind, config.colors, config.natural, config.streaks, config.markRadiant, config.sequence, config.track, config.eclipseScale, config.lat, config.lon, theme, shower, lang])

  const eventName = config.kind === 'meteor' ? shower.name[lang]
    : selected ? (config.kind === 'solar' ? t.solarKinds[selected.local.kind as SolarKind] : t.lunarKinds[selected.local.kind as LunarKind]) : ''
  const detail = config.kind === 'meteor' ? (night ? t.seenMeteor(shower.name[lang], night.rate) : '')
    : selected ? (config.kind === 'solar' ? t.seenSolar(eventName, Math.round(selected.local.amount * 100)) : t.seenLunar(eventName, selected.local.amount.toFixed(2))) : ''

  const mapOptions = useMemo((): MapOptions | null => {
    if (!drawing || !Number.isFinite(moment)) return null
    return {
      lat: config.lat, lon: config.lon, time: moment, projection: config.projection,
      palette: drawing.palette, font: config.font, glow: config.glow,
      constellations: config.constellations, constellationNames: config.constellationNames, starNames: config.starNames,
      planets: config.planets, moon: config.kind === 'meteor' && config.moon, milkyWay: config.milkyWay, grid: config.grid, compass: config.compass, starColors: config.starColors,
      magLimit: config.magLimit, starScale: config.starScale, lineWidth: 1, ring: config.ring, layout: config.layout, frame: config.frame,
      title: config.titleText ?? eventName, subtitle: config.subtitle, lang,
      watermark: canDownload ? undefined : `${BRAND.name.toUpperCase()} · ${t.watermark}`,
      lines: [
        config.showPlace ? (config.placeLabel || config.place) : '',
        config.showDate ? `${fmtDate.format(moment)} · ${fmtTime.format(moment)}` : '',
        config.showDetail ? detail : '',
        config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '',
      ],
      overlay: eventOverlay(drawing),
    }
  }, [config, drawing, moment, eventName, detail, lang, canDownload, t.watermark, fmtDate, fmtTime])

  useEffect(() => {
    if (!data || !mapOptions || !previewRef.current) return
    const id = requestAnimationFrame(() => renderPoster(previewRef.current!, PREVIEW_PX, (PREVIEW_PX * paper.h) / paper.w, data, mapOptions))
    return () => cancelAnimationFrame(id)
  }, [data, mapOptions, paper.w, paper.h, fontsReady])

  useEffect(() => {
    if (step !== 'style' || !data || !mapOptions || !drawing) return
    const id = setTimeout(() => {
      const c = document.createElement('canvas')
      const next: Record<string, string> = {}
      for (const [key, th] of Object.entries(THEMES)) {
        renderPoster(c, 150, (150 * paper.h) / paper.w, data, { ...mapOptions, palette: th.palette, font: th.font, glow: th.glow, constellationNames: false, starNames: false, watermark: undefined, overlay: eventOverlay({ ...drawing, palette: th.palette }) })
        next[key] = c.toDataURL('image/jpeg', 0.8)
      }
      setThumbs(next)
    }, 250)
    return () => clearTimeout(id)
  }, [step, data, mapOptions, drawing, paper.w, paper.h, fontsReady])

  useEffect(() => {
    if (!exportOpen) return
    const close = (e: MouseEvent) => !exportRef.current?.contains(e.target as Node) && setExportOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [exportOpen])

  const exportFile = async (kind: 'pdf' | 'png') => {
    if (!canDownload) { setAuthOpen('download'); return }
    if (!data || !mapOptions || mapOptions.watermark) return
    setExporting(kind)
    try {
      await new Promise((r) => setTimeout(r, 30))
      const base = `${BRAND.slug}-${config.kind === 'meteor' ? shower.id : `${config.kind}-eclipse`}-${new Date(moment).toISOString().slice(0, 10)}`
      if (kind === 'pdf') {
        await downloadVectorPdf({ draw: (c, w, h) => renderPoster(c, w, h, data, mapOptions), paper, dpi: config.dpi, title: mapOptions.title || 'Sky event', fileName: base })
        return
      }
      let pw = (paper.w / 25.4) * config.dpi, ph = (paper.h / 25.4) * config.dpi
      const MAX = 14_000_000
      if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
      const canvas = document.createElement('canvas')
      renderPoster(canvas, pw, ph, data, mapOptions)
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
    if (!name || !data || !mapOptions) return
    const settings: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(config)) if (!UI_KEYS.includes(k) && (withMoment || !MOMENT_KEYS.includes(k))) settings[k] = v
    let thumb: string | undefined
    try {
      const c = document.createElement('canvas')
      renderPoster(c, 150, (150 * paper.h) / paper.w, data, { ...mapOptions, watermark: undefined })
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
  const palette = mapOptions?.palette ?? theme.palette
  const mainBelow = drawing?.main ? drawing.main.alt < -0.5 : false
  const shiftMin = span ? Math.round((span.from - span.base) / 60000) : 0
  const shiftMax = span ? Math.round((span.to - span.base) / 60000) : 0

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
            <button type="button" onClick={() => (canDownload ? setExportOpen(!exportOpen) : setAuthOpen('download'))} disabled={!data || !mapOptions || auth.loading} className="btn-ghost hidden px-4 md:inline-flex" title={t.download}>{canDownload ? <Download className="size-4" /> : <Lock className="size-4" />}<span className="hidden xl:inline">{t.download}</span></button>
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
          <OrderPrint posterId="sky-event" label={mapOptions?.title ?? ''} pdfTitle={mapOptions?.title || 'sky-event'} paper={config.paper} setPaper={(v) => set('paper', v)}
            draw={data && mapOptions ? (c, w, h) => renderPoster(c, w, h, data, { ...mapOptions, watermark: undefined }) : null} ready={!!(data && mapOptions)} design={config as unknown as Record<string, unknown>} />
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
                  <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, placeLabel: '', shift: 0 }))} />
                  <Field label={t.kind}><Segmented value={config.kind} onChange={(v) => setConfig((c) => ({ ...c, kind: v, shift: 0 }))} options={[['solar', t.solar], ['lunar', t.lunar], ['meteor', t.meteor]]} /></Field>

                  {config.kind !== 'meteor' ? <>
                    <div className="flex items-center justify-between">
                      <button type="button" onClick={() => set('decade', decade - 10)} disabled={decade <= 1950} aria-label="−10" className="btn-ghost px-2.5"><ChevronLeft className="size-4" /></button>
                      <span className="font-display text-xl tabular-nums">{decade} – {decade + 9}</span>
                      <button type="button" onClick={() => set('decade', decade + 10)} disabled={decade >= 2090} aria-label="+10" className="btn-ghost px-2.5"><ChevronRight className="size-4" /></button>
                    </div>
                    {localList.length === 0 ? <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{t.noEclipses}</p> : (
                      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white text-sm">
                        {localList.map(({ e, local }) => {
                          const active = selected?.e.id === e.id
                          const kindName = e.body === 'solar' ? t.solarKinds[e.kind as SolarKind] : t.lunarKinds[e.kind as LunarKind]
                          const seen = !local.visible ? t.notVisible
                            : e.body === 'solar' ? `${t.covered(Math.round(local.amount * 100))} · ${t.high(Math.round(local.alt))}`
                            : `${t.mag(local.amount.toFixed(2))} · ${t.high(Math.round(local.alt))}`
                          return (
                            <li key={e.id}>
                              <button type="button" onClick={() => setConfig((c) => ({ ...c, eclipseId: e.id, shift: 0 }))}
                                className={`block w-full px-4 py-2.5 text-left transition ${active ? 'bg-ink text-paper' : 'hover:bg-paper'}`}>
                                <span className="flex items-baseline justify-between gap-2"><span className="font-medium">{fmtShort.format(e.peak)}</span><span className={`text-xs ${active ? 'text-paper/80' : 'text-muted'}`}>{kindName}</span></span>
                                <span className={`block text-xs tabular-nums ${active ? 'text-paper/80' : local.visible ? 'text-muted' : 'text-rose-700'}`}>{seen}</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    <Switch checked={config.showAll} onChange={(v) => set('showAll', v)}>{t.showAll}</Switch>
                  </> : <>
                    <div className="grid grid-cols-[1fr_7rem] gap-3">
                      <Field label={t.shower}>
                        <select value={config.shower} onChange={(e) => setConfig((c) => ({ ...c, shower: e.target.value, shift: 0 }))} className="field">
                          {SHOWERS.map((s) => <option key={s.id} value={s.id}>{s.name[lang]}</option>)}
                        </select>
                      </Field>
                      <Field label={t.year}><input type="number" min={1900} max={2100} value={config.showerYear} onChange={(e) => e.target.value && setConfig((c) => ({ ...c, showerYear: Number(e.target.value), shift: 0 }))} className="field tabular-nums" /></Field>
                    </div>
                    {night && (
                      <ul className="divide-y divide-line rounded-xl border border-line bg-white px-4 text-sm">
                        {([
                          [t.peak, `${fmtShort.format(night.peak)} · ${fmtTime.format(night.peak)}`],
                          [t.bestTime, `${fmtShort.format(night.best)} · ${fmtTime.format(night.best)}`],
                          [t.radiantHigh, `${Math.round(night.radiantAlt)}°`],
                          [t.rate, t.perHour(night.rate)],
                          [t.moonLight, t.moonLit(Math.round(night.moonLit * 100), night.moonAlt > 0)],
                          [t.parent, shower.parent],
                        ] as [string, string][]).map(([k, v]) => (
                          <li key={k} className="flex items-baseline justify-between gap-3 py-2"><span className="font-medium">{k}</span><span className="text-right tabular-nums text-muted">{v}</span></li>
                        ))}
                      </ul>
                    )}
                  </>}

                  {span && (
                    <div>
                      <Slider label={t.moment} value={Math.min(shiftMax, Math.max(shiftMin, config.shift))} min={shiftMin} max={shiftMax} step={1} onChange={(v) => set('shift', v)}
                        format={() => `${fmtTime.format(moment)}${config.shift === 0 ? ' ★' : ''}`} />
                      <p className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted">
                        <span>{mainBelow ? <span className="text-rose-700">{t.belowHorizon}</span> : t.momentHint}</span>
                        {config.shift !== 0 && <button type="button" onClick={() => set('shift', 0)} className="shrink-0 font-medium text-brass hover:text-ink">{t.reset}</button>}
                      </p>
                    </div>
                  )}
                  <Field label={t.zone}>
                    <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field">
                      {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
                    </select>
                  </Field>
                </Section>
              )}

              {step === 'text' && (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.textTitle}</h2>
                    <p className="mt-2 text-sm text-muted">{t.textLead}</p>
                  </div>
                  <Field label={t.title}><AutoText value={config.titleText} auto={eventName} onChange={(v) => set('titleText', v)} maxLength={60} className="field font-display text-lg" /></Field>
                  <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
                  <Field label={t.placeLabel}><AutoText value={config.placeLabel || (config.showPlace ? null : '')} auto={config.place}
                    onChange={(v) => setConfig((c) => ({ ...c, placeLabel: v === null || v === c.place ? '' : v, showPlace: v !== '' }))} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
                    <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
                    <Switch checked={config.showDetail} onChange={(v) => set('showDetail', v)}>{t.showDetail}</Switch>
                    <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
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
                </Section>
                <Section title={t.colors}>
                  <div className="grid grid-cols-6 gap-2">
                    {([['bg', t.bg], ['sky', t.skyC], ['star', t.stars], ['line', t.lines], ['ring', 'Ring'], ['text', t.textColor]] as [keyof Palette, string][]).map(([key, name]) => (
                      <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
                        <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
                          <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                            onChange={(e) => {
                              const v = e.target.value
                              const extra: Partial<Palette> = key === 'line' ? { line: v, grid: v } : key === 'text' ? { text: v, label: v } : { [key]: v }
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

              {step === 'sky' && <>
                <Section>
                  <h2 className="font-display text-3xl leading-none">{t.eventTitle}</h2>
                  {config.kind === 'meteor' ? <>
                    <Slider label={t.streaks} value={config.streaks} min={0} max={120} step={2} onChange={(v) => set('streaks', v)} />
                    <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                      <Switch checked={config.markRadiant} onChange={(v) => set('markRadiant', v)}>{t.markRadiant}</Switch>
                      <Switch checked={config.moon} onChange={(v) => set('moon', v)}>{t.moon}</Switch>
                    </div>
                  </> : <>
                    <Slider label={t.eclipseScale} value={config.eclipseScale} min={0.6} max={2.2} step={0.05} onChange={(v) => set('eclipseScale', v)} format={(v) => `${Math.round(v * 100)}%`} />
                    <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                      <Switch checked={config.sequence} onChange={(v) => set('sequence', v)}>{t.sequence}</Switch>
                      <Switch checked={config.track} onChange={(v) => set('track', v)}>{t.track}</Switch>
                      <Switch checked={config.natural} onChange={(v) => set('natural', v)}>{t.natural}</Switch>
                    </div>
                  </>}
                </Section>
                <Section title={t.skyTitle}>
                  <Field label={t.projection}><Segmented value={config.projection} onChange={(v) => set('projection', v)} options={[['equidistant', t.equidistant], ['stereographic', t.stereographic]]} /></Field>
                  <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
                    <Switch checked={config.constellations} onChange={(v) => set('constellations', v)}>{t.constellations}</Switch>
                    <Switch checked={config.constellationNames} onChange={(v) => set('constellationNames', v)}>{t.constellationNames}</Switch>
                    <Switch checked={config.starNames} onChange={(v) => set('starNames', v)}>{t.starNames}</Switch>
                    <Switch checked={config.planets} onChange={(v) => set('planets', v)}>{t.planets}</Switch>
                    <Switch checked={config.milkyWay} onChange={(v) => set('milkyWay', v)}>{t.milkyWay}</Switch>
                    <Switch checked={config.grid} onChange={(v) => set('grid', v)}>{t.grid}</Switch>
                    <Switch checked={config.compass} onChange={(v) => set('compass', v)}>{t.compass}</Switch>
                    <Switch checked={config.starColors} onChange={(v) => set('starColors', v)}>{t.starColors}</Switch>
                    <Switch checked={config.glow} onChange={(v) => set('glow', v)}>{t.glow}</Switch>
                  </div>
                  <Slider label={t.magLimit} value={config.magLimit} min={3} max={6.5} step={0.1} onChange={(v) => set('magLimit', v)} format={(v) => v.toFixed(1)} />
                  <Slider label={t.starScale} value={config.starScale} min={0.5} max={2} step={0.05} onChange={(v) => set('starScale', v)} format={(v) => `${Math.round(v * 100)}%`} />
                </Section>
              </>}

              {step === 'designs' && (
                <Section>
                  <div>
                    <h2 className="font-display text-3xl leading-none">{t.designsTitle}</h2>
                    <p className="mt-2 text-sm text-muted">{t.designsLead}</p>
                  </div>
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); savePreset() }}>
                    <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder={t.presetPh} maxLength={40} className="field min-w-0 flex-1" />
                    <button type="submit" disabled={!presetName.trim() || !mapOptions} className="btn-ink"><Bookmark className="size-4" />{t.save}</button>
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
            <span>{paper.label}{detail ? ` · ${detail}` : ''}</span>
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
