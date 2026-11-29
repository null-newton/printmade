import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { THEMES, type Palette } from '../star-map/render'
import { allTimeZones, dms } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { slug } from '../personal/art'
import { SkyStyleStep } from '../sky/ui'
import { formatDate, skyPalette } from '../sky/layout'
import { renderSunPath, type SunPathOptions } from './render'
import { analemma, dayPath, seasonDays, standardOffset, sunAt } from './sunpath'

const APP_ID = 'analemma'

const STR = {
  en: {
    steps: { place: 'Place', text: 'Words', style: 'Style', sun: 'Sun' },
    loading: 'Following the sun…',
    placeTitle: 'Your place', placeLead: 'Your house, garden or favourite bench. The design shows where the Sun stands at the same clock time on every day of the year: the figure-eight is the analemma.',
    year: 'Year', highlight: 'Mark a day', highlightOn: 'Mark a day in the design', highlightNote: 'A birthday or moving-in day: its path across the sky and the Sun at each hour.',
    textTitle: 'The words', textLead: 'Title and lines follow the place until you change them. An emptied field is left off the design.',
    title: 'Title', titleAuto: 'The sun over our house', subtitle: 'Dedication', subtitlePh: 'Home since 2016', placeLabel: 'Place name',
    showPlace: 'Place', showCoords: 'Coordinates', showYear: 'Year and clock',
    sunTitle: 'The sun', view: 'View', dome: 'Sky dome', horizon: 'Horizon',
    viewNote: 'Sky dome looks straight up, the horizon as the circle. Horizon is the view facing the Sun from your window.',
    hours: 'Clock times', noon: 'Noon', three: '9 · 12 · 15', every: 'Every hour',
    marks: 'Drawn as', dots: 'Days', line: 'Line', arcs: 'Solstice and equinox paths',
    layout: 'Layout', poster: 'With text', artOnly: 'Sky only', frame: 'Fine border around the design',
    seasons: ['Equinox', 'Summer solstice', 'Equinox', 'Winter solstice'], seasonsSouth: ['Equinox', 'Winter solstice', 'Equinox', 'Summer solstice'],
    clock: (y: number, tz: string) => `${y} · standard time ${tz}`,
    compass: ['N', 'E', 'S', 'W'] as [string, string, string, string],
  },
  nl: {
    steps: { place: 'Plaats', text: 'Woorden', style: 'Stijl', sun: 'Zon' },
    loading: 'De zon volgen…',
    placeTitle: 'Jouw plek', placeLead: 'Je huis, tuin of favoriete bankje. Het ontwerp toont waar de zon staat op hetzelfde kloktijdstip, elke dag van het jaar: de acht is het analemma.',
    year: 'Jaar', highlight: 'Een dag markeren', highlightOn: 'Een dag markeren in het ontwerp', highlightNote: 'Een verjaardag of verhuisdag: zijn baan langs de hemel en de zon op elk uur.',
    textTitle: 'De woorden', textLead: 'Titel en regels volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', titleAuto: 'De zon boven ons huis', subtitle: 'Opdracht', subtitlePh: 'Thuis sinds 2016', placeLabel: 'Plaatsnaam',
    showPlace: 'Plaats', showCoords: 'Coördinaten', showYear: 'Jaar en klok',
    sunTitle: 'De zon', view: 'Weergave', dome: 'Hemelkoepel', horizon: 'Horizon',
    viewNote: 'Hemelkoepel kijkt recht omhoog, met de horizon als cirkel. Horizon is het zicht naar de zon vanuit je raam.',
    hours: 'Kloktijden', noon: 'Middag', three: '9 · 12 · 15', every: 'Elk uur',
    marks: 'Getekend als', dots: 'Dagen', line: 'Lijn', arcs: 'Banen op zonnewende en equinox',
    layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen de hemel', frame: 'Fijne rand rond het ontwerp',
    seasons: ['Equinox', 'Zomerzonnewende', 'Equinox', 'Winterzonnewende'], seasonsSouth: ['Equinox', 'Winterzonnewende', 'Equinox', 'Zomerzonnewende'],
    clock: (y: number, tz: string) => `${y} · standaardtijd ${tz}`,
    compass: ['N', 'O', 'Z', 'W'] as [string, string, string, string],
  },
}

type Hours = 'noon' | 'three' | 'every'
const HOURS: Record<Hours, number[]> = { noon: [12], three: [9, 12, 15], every: [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] }

export function Studio() {
  const t = useT(STR)
  const { locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels',
    year: new Date().getFullYear(), date: '2016-06-18', showHighlight: true,
    titleText: null as string | null, subtitle: '', placeText: null as string | null,
    showPlace: true, showCoords: true, showYear: false,
    projection: 'horizon' as 'dome' | 'horizon', hours: 'every' as Hours, marks: 'dots' as 'dots' | 'line', arcs: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<Palette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const { lat, lon, tz, year } = config
  const offset = useMemo(() => standardOffset(tz, year), [tz, year])
  const loops = useMemo(() => HOURS[config.hours].map((hour) => ({ hour, points: analemma(year, hour, lat, lon, offset) }))
    .filter((l) => l.points.some((p) => p.alt > 3)), [config.hours, year, lat, lon, offset])
  const seasons = useMemo(() => seasonDays(year), [year])
  const south = lat < 0
  const arcs = useMemo(() => config.arcs ? [seasons[1], seasons[0], seasons[3]].map((d, i) => ({
    label: (south ? t.seasonsSouth : t.seasons)[[1, 0, 3][i]],
    points: dayPath(Date.UTC(year, 0, 1 + d), lat, lon, offset),
  })) : [], [config.arcs, seasons, year, lat, lon, offset, south, t])
  const highlight = useMemo(() => {
    if (!config.showHighlight) return null
    const [, m, d] = config.date.split('-').map(Number)
    if (!m || !d) return null
    const day = Date.UTC(year, m - 1, d)
    return { label: '', path: dayPath(day, lat, lon, offset), suns: HOURS[config.hours].map((h) => sunAt(day + h * 3600000 - offset * 60000, lat, lon)) }
  }, [config.showHighlight, config.date, config.hours, year, lat, lon, offset])
  const monthStarts = useMemo(() => Array.from({ length: 12 }, (_, m) => (Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / 86400000), [year])

  const city = config.place.split(',')[0]?.trim() ?? ''
  const palette = skyPalette(config)
  const theme = THEMES[config.theme] ?? THEMES.paper
  const utc = `UTC${offset >= 0 ? '+' : '−'}${Math.floor(Math.abs(offset) / 60)}${Math.abs(offset) % 60 ? `:${String(Math.abs(offset) % 60).padStart(2, '0')}` : ''}`
  const lines = [
    [config.showPlace ? config.placeText ?? city : '', config.showCoords ? `${dms(lat, 'N', 'S')} ${dms(lon, 'E', 'W')}` : ''].filter(Boolean).join(' · '),
    [config.showHighlight ? formatDate(config.date, locale, { day: 'numeric', month: 'long' }) : '', config.showYear ? t.clock(year, utc) : ''].filter(Boolean).join(' · '),
  ]
  const linesKey = lines.join('|'), paletteKey = JSON.stringify(palette)

  const options = useMemo((): SunPathOptions => ({
    loops, arcs, highlight, monthStarts, projection: config.projection, marks: config.marks, south, compass: t.compass,
    layout: config.layout, frame: config.frame, palette: JSON.parse(paletteKey) as Palette, font: config.font, glow: theme.glow,
    title: config.titleText ?? t.titleAuto, subtitle: config.subtitle, lines: linesKey.split('|'),
  }), [loops, arcs, highlight, monthStarts, config.projection, config.marks, south, t, config.layout, config.frame, paletteKey, config.font, theme.glow, config.titleText, config.subtitle, linesKey])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderSunPath(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = THEMES[id]
    renderSunPath(c, w, h, { ...options, palette: th.palette, font: th.font, glow: th.glow })
  }, [options])

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, placeText: null }))} />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.year}><input type="number" min={1900} max={2100} value={config.year} onChange={(e) => { const v = Number(e.target.value); if (v >= 1900 && v <= 2100) set('year', v) }} className="field" /></Field>
            <Field label={t.highlight}><input type="date" value={config.date} disabled={!config.showHighlight} onChange={(e) => e.target.value && set('date', e.target.value)} className="field disabled:opacity-40" /></Field>
          </div>
          <Switch checked={config.showHighlight} onChange={(v) => set('showHighlight', v)}>{t.highlightOn}</Switch>
          <p className="-mt-2 text-xs text-muted">{t.highlightNote}</p>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.textTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.textLead}</p>
          </div>
          <Field label={t.title}><AutoText value={config.titleText} auto={t.titleAuto} onChange={(v) => set('titleText', v)} maxLength={60} className="field font-display text-lg" /></Field>
          <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
          <Field label={t.placeLabel}><AutoText value={config.placeText} auto={city} onChange={(v) => set('placeText', v)} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
            <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
            <Switch checked={config.showYear} onChange={(v) => set('showYear', v)}>{t.showYear}</Switch>
          </div>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <SkyStyleStep config={config} setConfig={setConfig} palette={palette} drawThumb={drawThumb} colorKeys={['bg', 'sky', 'star', 'line', 'ring', 'label', 'text']} />,
    },
    {
      id: 'sun', label: t.steps.sun, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.sunTitle}</h2>
          <Field label={t.view} hint={t.viewNote}><Segmented value={config.projection} onChange={(v) => set('projection', v)} options={[['dome', t.dome], ['horizon', t.horizon]]} /></Field>
          <Field label={t.hours}><Segmented value={config.hours} onChange={(v) => set('hours', v)} options={[['noon', t.noon], ['three', t.three], ['every', t.every]]} /></Field>
          <Field label={t.marks}><Segmented value={config.marks} onChange={(v) => set('marks', v)} options={[['dots', t.dots], ['line', t.line]]} /></Field>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.arcs} onChange={(v) => set('arcs', v)}>{t.arcs}</Switch>
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'year', 'date', 'showHighlight', 'titleText', 'subtitle', 'placeText', 'showPlace', 'showCoords', 'showYear']}
      fileName={`sun-path-${slug(city, 'place')}`} pdfTitle={options.title || 'Sun path'}
      footer={`${year} · ${utc}`} />
  )
}
