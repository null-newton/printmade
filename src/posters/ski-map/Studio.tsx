import { useCallback, useMemo } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { PAPERS } from '../print'
import { allTimeZones } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround, boxSizeKm, niceInterval, smooth } from '../map/geo'
import { useElevation, useLoaded } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep, PresetChips } from '../map/ui'
import { metres, splitPlace } from '../map/format'
import { RESORTS, fetchSkiArea, loadResort } from './ski'
import { renderSki, type SkiOptions } from './render'

const APP_ID = 'ski-map'

const STR = {
  en: {
    steps: { resort: 'Resort', text: 'Words', style: 'Style', map: 'Pistes' },
    loading: 'Taking the first lift…', fetching: 'Loading pistes…', failed: 'The piste data could not be loaded (the OpenStreetMap server may be busy). Try again in a moment.',
    resortTitle: 'Your mountain', resortLead: 'Pistes and lifts from OpenStreetMap over the shape of the mountain. Pick a resort, or search for any ski area.',
    famous: 'Resorts', own: 'Or any ski area', size: 'Map size', sizeFmt: (km: number) => `${(km * 2).toFixed(1)} km across`,
    found: (p: number, l: number) => `${p} pistes · ${l} lifts`, none: 'No pistes mapped here.',
    textLead: 'Name, region and the height of the slopes follow the resort until you change them. An emptied field is left off the design.',
    subtitlePh: 'Our first winter together', country: 'Second line', heights: 'Heights line',
    mapTitle: 'The pistes', grading: 'Piste colours', eu: 'Europe · blue, red, black', na: 'North America · green, blue, black',
    relief: 'Mountain', contours: 'Contours', shaded: 'Shaded', plain: 'Plain', lifts: 'Lifts', areas: 'Open slopes (areas)', legend: 'Colour key', weight: 'Line weight',
  },
  nl: {
    steps: { resort: 'Skigebied', text: 'Woorden', style: 'Stijl', map: 'Pistes' },
    loading: 'De eerste lift nemen…', fetching: 'Pistes laden…', failed: 'De pistegegevens konden niet geladen worden (de OpenStreetMap-server is misschien druk). Probeer het zo meteen opnieuw.',
    resortTitle: 'Jullie berg', resortLead: 'Pistes en liften uit OpenStreetMap over de vorm van de berg. Kies een skigebied, of zoek eender welk skigebied.',
    famous: 'Skigebieden', own: 'Of eender welk skigebied', size: 'Grootte van de kaart', sizeFmt: (km: number) => `${(km * 2).toFixed(1).replace('.', ',')} km breed`,
    found: (p: number, l: number) => `${p} pistes · ${l} liften`, none: 'Hier zijn geen pistes in kaart gebracht.',
    textLead: 'Naam, streek en de hoogte van de pistes volgen het skigebied tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Onze eerste winter samen', country: 'Tweede regel', heights: 'Hoogteregel',
    mapTitle: 'De pistes', grading: 'Kleuren van de pistes', eu: 'Europa · blauw, rood, zwart', na: 'Noord-Amerika · groen, blauw, zwart',
    relief: 'Berg', contours: 'Hoogtelijnen', shaded: 'Schaduw', plain: 'Leeg', lifts: 'Liften', areas: 'Open hellingen (vlakken)', legend: 'Kleurenlegende', weight: 'Lijndikte',
  },
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    resort: 'zermatt', place: 'Zermatt', lat: 45.98, lon: 7.73, tz: 'Europe/Zurich', radius: 4,
    titleText: null as string | null, subtitle: '', countryText: null as string | null, heightsText: null as string | null,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    grading: 'eu' as SkiOptions['grading'], relief: 'shaded' as SkiOptions['relief'], lifts: true, areas: true, legend: true, weight: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const resort = RESORTS.find((r) => r.id === config.resort) ?? null
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  // a ready-made resort is framed by its own box; any other place by the size slider
  const centre = resort ? { lat: (resort.box.s + resort.box.n) / 2, lon: (resort.box.w + resort.box.e) / 2 } : { lat: config.lat, lon: config.lon }
  const radius = resort ? (() => { const s = boxSizeKm(resort.box), L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster'); return Math.max(s.w / 2, (s.h / 2) * (L.w / L.h)) * 0.98 })()
    : Math.min(15, Math.max(1, config.radius))
  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    return bboxAround(centre.lat, centre.lon, radius * 1.03, radius * (L.h / L.w) * 1.03)
  }, [centre.lat, centre.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const area = useLoaded(resort ? `resort:${resort.id}` : `box:${[box.s, box.w, box.n, box.e].map((v) => v.toFixed(3)).join(',')}`,
    () => (resort ? loadResort(resort.id) : fetchSkiArea(box)), resort ? 0 : 900)
  const elev = useElevation(box, 700)
  const grid = useMemo(() => (elev.data ? smooth(elev.data, 2) : null), [elev.data])
  const interval = elev.data ? niceInterval(elev.data.max - elev.data.min, 40) : 50

  // height of the slopes: lowest and highest point of any piste
  const heights = useMemo(() => {
    if (!area.data || !elev.data) return ''
    let lo = Infinity, hi = -Infinity
    const e = elev.data
    for (const p of area.data.pistes) for (let i = 0; i < p.line.length; i += 2) {
      const gx = Math.round((p.line[i] - e.x0) / e.step), gy = Math.round((e.y0 - p.line[i + 1]) / e.step)
      if (gx < 0 || gy < 0 || gx >= e.w || gy >= e.h) continue
      const v = e.data[gy * e.w + gx]
      if (v < lo) lo = v
      if (v > hi) hi = v
    }
    return Number.isFinite(lo) ? `${metres(lo).replace(' m', '')} – ${metres(hi)}` : ''
  }, [area.data, elev.data])

  const [city, rest] = splitPlace(config.place)
  const autoTitle = resort?.name ?? city
  const autoCountry = resort?.country[lang] ?? rest
  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const options = useMemo((): SkiOptions => ({
    area: area.data, elev: elev.data, grid, lat: centre.lat, lon: centre.lon, radius,
    grading: config.grading, relief: config.relief, lifts: config.lifts, areas: config.areas, legend: config.legend, interval, weight: config.weight,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.countryText ?? autoCountry, config.heightsText ?? heights],
  }), [area.data, elev.data, grid, centre.lat, centre.lon, radius, config, interval, theme, autoTitle, autoCountry, heights])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderSki(c, w, h, options, lang, wm) }, [options, fontsReady, lang])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderSki(c, w, h, { ...options, palette: th.palette, font: th.font, relief: 'contours' }, lang)
  }, [options, lang])

  const busy = area.loading || elev.loading
  const steps = [
    {
      id: 'resort', label: t.steps.resort, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.resortTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.resortLead}</p>
          </div>
          <PresetChips items={RESORTS} value={config.resort} group={() => t.famous}
            onPick={(r) => setConfig((c) => ({ ...c, resort: r.id, place: r.name, titleText: null, countryText: null, heightsText: null, grading: r.box.w < -30 ? 'na' : 'eu' }))} />
          <div>
            <span className="eyebrow">{t.own}</span>
            <div className="mt-1.5"><PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, resort: '', titleText: null, countryText: null, heightsText: null }))} /></div>
          </div>
          {!resort && <Slider label={t.size} value={radius} min={1} max={15} step={0.1} scale="log" onChange={(v) => set('radius', v)} format={(v) => t.sizeFmt(v)} />}
          {area.data && <p className="text-xs tabular-nums text-muted">{area.data.pistes.length ? t.found(area.data.pistes.length, area.data.lifts.length) : t.none}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.country}><AutoText value={config.countryText} auto={autoCountry} onChange={(v) => set('countryText', v)} /></Field>
          <Field label={t.heights}><AutoText value={config.heightsText} auto={heights} onChange={(v) => set('heightsText', v)} /></Field>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={area.data ? drawThumb : null}
          colorKeys={['bg', 'road', 'contour', 'contourMajor', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <Field label={t.grading}>
            <select value={config.grading} onChange={(e) => set('grading', e.target.value as SkiOptions['grading'])} className="field">
              <option value="eu">{t.eu}</option>
              <option value="na">{t.na}</option>
            </select>
          </Field>
          <Field label={t.relief}><Segmented value={config.relief} onChange={(v) => set('relief', v)} options={[['shaded', t.shaded], ['contours', t.contours], ['plain', t.plain]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.lifts} onChange={(v) => set('lifts', v)}>{t.lifts}</Switch>
            <Switch checked={config.areas} onChange={(v) => set('areas', v)}>{t.areas}</Switch>
            <Switch checked={config.legend} onChange={(v) => set('legend', v)}>{t.legend}</Switch>
          </div>
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!area.data && !!elev.data && !busy} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['resort', 'place', 'lat', 'lon', 'tz', 'radius', 'titleText', 'subtitle', 'countryText', 'heightsText']}
      fileName={`ski-${autoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'Ski map'}
      footer={area.data ? t.found(area.data.pistes.length, area.data.lifts.length) : null}
      status={busy ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : area.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
