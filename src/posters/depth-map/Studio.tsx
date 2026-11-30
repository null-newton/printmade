import { useCallback, useMemo } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { PAPERS } from '../print'
import { allTimeZones, dms } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround, niceInterval, smooth } from '../map/geo'
import { useElevation, useMapData } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep, PresetChips } from '../map/ui'
import { metres, splitPlace } from '../map/format'
import { depthsOf, renderDepth, type DepthOptions } from './render'

const APP_ID = 'depth-map'
const SAMPLES = 800

const c = (en: string, nl = en) => ({ en, nl })
/** Waters whose depths are in the elevation data (ocean surveys, NOAA's coastal and Great Lakes models). */
const WATERS = [
  { id: 'superior', name: 'Lake Superior', country: c('United States · Canada', 'Verenigde Staten · Canada'), lat: 47.6, lon: -87.5, radius: 300 },
  { id: 'michigan', name: 'Lake Michigan', country: c('United States', 'Verenigde Staten'), lat: 44.0, lon: -87.1, radius: 230 },
  { id: 'ontario', name: 'Lake Ontario', country: c('Canada · United States', 'Canada · Verenigde Staten'), lat: 43.65, lon: -77.85, radius: 170 },
  { id: 'monterey', name: 'Monterey Canyon', country: c('California, United States', 'Californië, Verenigde Staten'), lat: 36.75, lon: -122.05, radius: 40 },
  { id: 'puget', name: 'Puget Sound', country: c('Washington, United States', 'Washington, Verenigde Staten'), lat: 47.6, lon: -122.5, radius: 45 },
  { id: 'hawaii', name: 'Hawaiʻi', country: c('Big Island, Hawaii'), lat: 19.6, lon: -155.5, radius: 140 },
  { id: 'mariana', name: 'Mariana Trench', country: c('Pacific Ocean', 'Stille Oceaan'), lat: 11.6, lon: 142.4, radius: 300 },
  { id: 'gibraltar', name: 'Strait of Gibraltar', country: c('Spain · Morocco', 'Spanje · Marokko'), lat: 35.95, lon: -5.55, radius: 45 },
  { id: 'iceland', name: 'Iceland', country: c('North Atlantic', 'Noord-Atlantische Oceaan'), lat: 64.9, lon: -18.7, radius: 380 },
  { id: 'north-sea', name: 'North Sea', country: c('Europe', 'Europa'), lat: 56.0, lon: 3.0, radius: 600 },
]

const STR = {
  en: {
    steps: { place: 'Water', text: 'Words', style: 'Style', map: 'Depths' },
    loading: 'Sounding the depths…', fetching: 'Loading depths…', failed: 'The depth data could not be loaded. Try again in a moment.',
    placeTitle: 'Your water', placeLead: 'A lake, a bay, a stretch of sea. Depths come from ocean surveys and, in North America, NOAA\'s coastal and Great Lakes models; most other lakes have no surveyed bottom and show as one flat colour.',
    famous: 'Ready-made', own: 'Or any coast or lake',
    radius: 'Map size', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1) : Math.round(km * 2)} km across`,
    deepest: (m: string) => `Deepest point ${m}`, flat: 'No depths found here: the water shows as one colour.',
    textLead: 'Name and region follow the water until you change them. An emptied field is left off the design.',
    subtitlePh: 'Where we learned to sail', country: 'Second line', depthLine: 'Depth line', showCoords: 'Show coordinates',
    mapTitle: 'The depths', interval: 'Depth bands every', auto: (m: number) => `Automatic · ${m} m`, every: (m: number) => `${m} m`,
    bands: 'Coloured depth bands', lines: 'Depth lines', coast: 'Shore line', legend: 'Depth scale',
    land: 'Land', plain: 'Plain', contours: 'Contours', shaded: 'Shaded', weight: 'Line weight',
  },
  nl: {
    steps: { place: 'Water', text: 'Woorden', style: 'Stijl', map: 'Dieptes' },
    loading: 'De diepte peilen…', fetching: 'Dieptes laden…', failed: 'De dieptegegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placeTitle: 'Jouw water', placeLead: 'Een meer, een baai, een stuk zee. De dieptes komen uit zeekaarten en, in Noord-Amerika, uit de kust- en Grote Merenmodellen van NOAA; van de meeste andere meren is de bodem niet opgemeten en zie je één vlakke kleur.',
    famous: 'Kant-en-klaar', own: 'Of eender welke kust of meer',
    radius: 'Grootte van de kaart', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1).replace('.', ',') : Math.round(km * 2)} km breed`,
    deepest: (m: string) => `Diepste punt ${m}`, flat: 'Hier zijn geen dieptes gevonden: het water krijgt één kleur.',
    textLead: 'Naam en streek volgen het water tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Waar we leerden zeilen', country: 'Tweede regel', depthLine: 'Diepteregel', showCoords: 'Coördinaten tonen',
    mapTitle: 'De dieptes', interval: 'Dieptebanden om de', auto: (m: number) => `Automatisch · ${m} m`, every: (m: number) => `${m} m`,
    bands: 'Gekleurde dieptebanden', lines: 'Dieptelijnen', coast: 'Oeverlijn', legend: 'Dieptelegende',
    land: 'Land', plain: 'Leeg', contours: 'Hoogtelijnen', shaded: 'Schaduw', weight: 'Lijndikte',
  },
}

const INTERVALS = [0, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    water: 'monterey', place: 'Monterey Canyon', lat: 36.75, lon: -122.05, tz: 'America/Los_Angeles', radius: 40,
    titleText: null as string | null, subtitle: '', countryText: null as string | null, depthText: null as string | null, showCoords: true,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    interval: 0, weight: 1, bands: true, lines: true, coast: true, legend: true, land: 'shaded' as DepthOptions['land'],
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const preset = WATERS.find((w) => w.id === config.water) ?? null
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const radius = Math.min(800, Math.max(1, config.radius))
  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    return bboxAround(config.lat, config.lon, radius * 1.03, radius * (L.h / L.w) * 1.03)
  }, [config.lat, config.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const elev = useElevation(box, SAMPLES)
  const water = useMapData(box, 'major')
  const grid = useMemo(() => (elev.data ? smooth(elev.data, 2) : null), [elev.data])
  const depths = useMemo(() => (elev.data && grid && !water.loading ? depthsOf(elev.data, grid, water.data) : null), [elev.data, grid, water.data, water.loading])
  const max = depths?.max ?? 0
  const autoInterval = niceInterval(max, 10)
  const interval = config.interval || autoInterval

  const [city, rest] = splitPlace(config.place)
  const autoTitle = preset?.name ?? city
  const autoCountry = preset?.country[lang] ?? rest
  const autoDepth = max > 1 ? t.deepest(metres(max)) : ''
  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const options = useMemo((): DepthOptions => ({
    elev: elev.data, grid, water: water.data, depths, lat: config.lat, lon: config.lon, radius,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
    interval, weight: config.weight, bands: config.bands, lines: config.lines, coast: config.coast, land: config.land, legend: config.legend,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines2: [
      config.countryText ?? autoCountry,
      [config.depthText ?? autoDepth, config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : ''].filter(Boolean).join('  ·  '),
    ],
  }), [elev.data, grid, water.data, depths, config, radius, theme, interval, autoTitle, autoCountry, autoDepth, lang])

  const draw = useCallback((cv: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderDepth(cv, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, cv: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderDepth(cv, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const busy = elev.loading || water.loading
  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PresetChips items={WATERS} value={config.water} group={() => t.famous}
            onPick={(w) => setConfig((cf) => ({ ...cf, water: w.id, place: w.name, lat: w.lat, lon: w.lon, radius: w.radius, titleText: null, countryText: null, depthText: null }))} />
          <div>
            <span className="eyebrow">{t.own}</span>
            <div className="mt-1.5"><PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((cf) => ({ ...cf, ...p, water: '', titleText: null, countryText: null, depthText: null }))} /></div>
          </div>
          <Slider label={t.radius} value={radius} min={1} max={800} step={1} scale="log" onChange={(v) => set('radius', v)} format={(v) => t.radiusFmt(v)} />
          {depths && <p className="-mt-2 text-xs tabular-nums text-muted">{max > 1 ? t.deepest(metres(max)) : t.flat}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.country}><AutoText value={config.countryText} auto={autoCountry} onChange={(v) => set('countryText', v)} /></Field>
          <Field label={t.depthLine}><AutoText value={config.depthText} auto={autoDepth} onChange={(v) => set('depthText', v)} /></Field>
          <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={depths ? drawThumb : null}
          colorKeys={['bg', 'land', 'water', 'contourMajor', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <Field label={t.interval}>
            <select value={config.interval} onChange={(e) => set('interval', Number(e.target.value))} className="field">
              {INTERVALS.map((m) => <option key={m} value={m}>{m ? t.every(m) : t.auto(autoInterval)}</option>)}
            </select>
          </Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.bands} onChange={(v) => set('bands', v)}>{t.bands}</Switch>
            <Switch checked={config.lines} onChange={(v) => set('lines', v)}>{t.lines}</Switch>
            <Switch checked={config.coast} onChange={(v) => set('coast', v)}>{t.coast}</Switch>
            <Switch checked={config.legend} onChange={(v) => set('legend', v)}>{t.legend}</Switch>
          </div>
          <Field label={t.land}><Segmented value={config.land} onChange={(v) => set('land', v)} options={[['plain', t.plain], ['contours', t.contours], ['shaded', t.shaded]]} /></Field>
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!depths && !busy} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['water', 'place', 'lat', 'lon', 'tz', 'radius', 'titleText', 'subtitle', 'countryText', 'depthText', 'showCoords']}
      fileName={`depths-${autoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'Depth map'}
      footer={depths ? (max > 1 ? t.deepest(metres(max)) : t.flat) : null}
      status={busy ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : elev.error || water.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
