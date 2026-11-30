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
import { useElevation } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep, PresetChips } from '../map/ui'
import { metres, splitPlace } from '../map/format'
import { SUMMITS } from './peaks'
import { renderPeak, type PeakOptions, type PeakStyle } from './render'

const APP_ID = 'peak'
const SAMPLES = 900

const STR = {
  en: {
    steps: { place: 'Peak', text: 'Words', style: 'Style', map: 'Relief' },
    loading: 'Climbing…', fetching: 'Loading elevation…', failed: 'The elevation data could not be loaded. Try again in a moment.',
    placeTitle: 'Your mountain', placeLead: 'Pick a famous peak or national park, or search for your own: the hill behind the house counts too.',
    peaks: 'Famous peaks', parks: 'National parks & ranges', own: 'Or any place',
    radius: 'Map size', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1) : Math.round(km * 2)} km across`,
    range: (lo: string, hi: string) => `From ${lo} to ${hi}`,
    textLead: 'Name, region and height follow the peak until you change them. An emptied field is left off the design.',
    subtitlePh: 'Summited 14 August 2026', country: 'Second line', height: 'Height line', showCoords: 'Show coordinates',
    mapTitle: 'The relief', style: 'Style', contours: 'Contours', ridges: 'Ridgelines', bands: 'Layer tints',
    interval: 'Contour interval', auto: (m: number) => `Automatic · ${m} m`, every: (m: number) => `${m} m`,
    weight: 'Line weight', hillshade: 'Hill shading', sea: 'Colour the sea', peak: 'Mark the highest point',
    rows: 'Number of lines', lift: 'Height of the ridges',
    footer: (s: string) => s,
  },
  nl: {
    steps: { place: 'Top', text: 'Woorden', style: 'Stijl', map: 'Reliëf' },
    loading: 'Aan het klimmen…', fetching: 'Hoogtes laden…', failed: 'De hoogtegegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placeTitle: 'Jouw berg', placeLead: 'Kies een bekende top of een nationaal park, of zoek je eigen plek: de heuvel achter het huis telt ook.',
    peaks: 'Bekende toppen', parks: 'Nationale parken & gebergtes', own: 'Of eender welke plek',
    radius: 'Grootte van de kaart', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1).replace('.', ',') : Math.round(km * 2)} km breed`,
    range: (lo: string, hi: string) => `Van ${lo} tot ${hi}`,
    textLead: 'Naam, streek en hoogte volgen de top tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Beklommen op 14 augustus 2026', country: 'Tweede regel', height: 'Hoogteregel', showCoords: 'Coördinaten tonen',
    mapTitle: 'Het reliëf', style: 'Stijl', contours: 'Hoogtelijnen', ridges: 'Bergruggen', bands: 'Hoogtekleuren',
    interval: 'Afstand tussen hoogtelijnen', auto: (m: number) => `Automatisch · ${m} m`, every: (m: number) => `${m} m`,
    weight: 'Lijndikte', hillshade: 'Reliëfschaduw', sea: 'Zee inkleuren', peak: 'Hoogste punt aanduiden',
    rows: 'Aantal lijnen', lift: 'Hoogte van de ruggen',
    footer: (s: string) => s,
  },
}

const INTERVALS = [0, 5, 10, 20, 25, 50, 100, 200]

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    summit: 'matterhorn', place: 'Matterhorn', lat: 45.9763, lon: 7.6586, tz: 'Europe/Zurich', radius: 6,
    titleText: null as string | null, subtitle: '', countryText: null as string | null, heightText: null as string | null, showCoords: true,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<MapPalette>,
    style: 'contours' as PeakStyle, interval: 0, weight: 1, hillshade: 0.35, sea: true, peak: false, rows: 48, lift: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const summit = SUMMITS.find((s) => s.id === config.summit) ?? null
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const radius = Math.min(80, Math.max(0.5, config.radius))
  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    // ridgelines rise above the line they start on: fetch a little more to the north
    return bboxAround(config.lat, config.lon, radius * 1.03, radius * (L.h / L.w) * 1.15)
  }, [config.lat, config.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const elev = useElevation(box, SAMPLES)
  const grid = useMemo(() => (elev.data ? smooth(elev.data, config.style === 'ridges' ? 1 : 2) : null), [elev.data, config.style])
  const lo = elev.data ? Math.max(config.sea ? 0 : -Infinity, elev.data.min) : 0
  const hi = elev.data ? elev.data.max : 0
  const autoInterval = niceInterval(hi - lo, 55)
  const interval = config.interval || autoInterval

  const [city, rest] = splitPlace(config.place)
  const autoTitle = summit?.name ?? city
  const autoCountry = summit?.country[lang] ?? rest
  const autoHeight = summit?.height ? metres(summit.height) : elev.data ? metres(hi) : ''
  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.paper
  const options = useMemo((): PeakOptions => ({
    elev: elev.data, grid, lat: config.lat, lon: config.lon, radius, style: config.style,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
    interval, weight: config.weight, hillshade: config.hillshade, sea: config.sea, peak: config.peak, rows: config.rows, lift: config.lift,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [
      config.countryText ?? autoCountry,
      [config.heightText ?? autoHeight, config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : ''].filter(Boolean).join('  ·  '),
    ],
  }), [elev.data, grid, config, radius, theme, interval, autoTitle, autoCountry, autoHeight, lang])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderPeak(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderPeak(c, w, h, { ...options, palette: th.palette, font: th.font, hillshade: 0 })
  }, [options])

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PresetChips items={SUMMITS} value={config.summit} group={(s) => (s.kind === 'peak' ? t.peaks : t.parks)}
            onPick={(s) => setConfig((c) => ({ ...c, summit: s.id, place: s.name, lat: s.lat, lon: s.lon, radius: s.radius, titleText: null, countryText: null, heightText: null }))} />
          <div>
            <span className="eyebrow">{t.own}</span>
            <div className="mt-1.5"><PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, summit: '', titleText: null, countryText: null, heightText: null }))} /></div>
          </div>
          <Slider label={t.radius} value={radius} min={0.5} max={80} step={0.5} scale="log" onChange={(v) => set('radius', v)} format={(v) => t.radiusFmt(v)} />
          {elev.data && <p className="-mt-2 text-xs tabular-nums text-muted">{t.range(metres(lo), metres(hi))}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.country}><AutoText value={config.countryText} auto={autoCountry} onChange={(v) => set('countryText', v)} /></Field>
          <Field label={t.height}><AutoText value={config.heightText} auto={autoHeight} onChange={(v) => set('heightText', v)} /></Field>
          <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={elev.data ? drawThumb : null}
          colorKeys={['bg', 'water', 'contour', 'contourMajor', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <Field label={t.style}><Segmented value={config.style} onChange={(v) => set('style', v)} options={[['contours', t.contours], ['ridges', t.ridges], ['bands', t.bands]]} /></Field>
          {config.style === 'ridges' ? <>
            <Slider label={t.rows} value={config.rows} min={20} max={160} step={1} onChange={(v) => set('rows', v)} />
            <Slider label={t.lift} value={config.lift} min={0.3} max={3} step={0.05} onChange={(v) => set('lift', v)} format={(v) => `${Math.round(v * 100)}%`} />
          </> : <>
            <Field label={t.interval}>
              <select value={config.interval} onChange={(e) => set('interval', Number(e.target.value))} className="field">
                {INTERVALS.map((m) => <option key={m} value={m}>{m ? t.every(m) : t.auto(autoInterval)}</option>)}
              </select>
            </Field>
            <Slider label={t.hillshade} value={config.hillshade} min={0} max={1} step={0.05} onChange={(v) => set('hillshade', v)} format={(v) => `${Math.round(v * 100)}%`} />
          </>}
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.sea} onChange={(v) => set('sea', v)}>{t.sea}</Switch>
            {config.style !== 'ridges' && <Switch checked={config.peak} onChange={(v) => set('peak', v)}>{t.peak}</Switch>}
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!elev.data && !elev.loading} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['summit', 'place', 'lat', 'lon', 'tz', 'radius', 'titleText', 'subtitle', 'countryText', 'heightText', 'showCoords']}
      fileName={`peak-${autoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'Peak'}
      footer={elev.data ? t.footer(t.range(metres(lo), metres(hi))) : null}
      status={elev.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : elev.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
