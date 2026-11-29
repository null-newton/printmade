import { useCallback, useMemo } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { PAPERS } from '../print'
import { FONTS } from '../star-map/render'
import { allTimeZones, dms } from '../star-map/time'
import { PaperSelect, PosterStudio, ThemeGrid, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround, niceInterval, projector, smooth, type Elevation } from '../map/geo'
import { useElevation } from '../map/hooks'
import { MAP_THEMES, drawLayer, clipToMap, idOf, drawContours, drawCredit, drawFrame, drawMapBorder, drawMarker, drawPeak, drawText, finish, mapLayout, peakIn, type MapPalette, type Marker, type Shape } from '../map/render'

const APP_ID = 'topo-map'
const SAMPLES = 900

const STR = {
  en: {
    steps: { place: 'Place', text: 'Words', style: 'Style', map: 'Contours' },
    loading: 'Reading the land…', fetching: 'Loading elevation…', failed: 'The elevation data could not be loaded. Try again in a moment.',
    placeTitle: 'Your place', placeLead: 'A mountain you climbed, the valley you grew up in, an island. Hills show best on maps 10 km across or more.',
    radius: 'Map size', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1) : Math.round(km * 2)} km across`,
    range: (lo: number, hi: number) => `From ${lo.toLocaleString('en')} to ${hi.toLocaleString('en')} m`,
    textTitle: 'The words', textLead: 'Title and second line follow the place until you change them. An emptied field is left off the design.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Our summit', country: 'Second line', showCountry: 'Show second line', showCoords: 'Show coordinates', showHigh: 'Show the highest point',
    layout: 'Layout', poster: 'With text', mapOnly: 'Map only', frame: 'Fine border around the design',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format', shape: 'Map shape', rect: 'Rectangle', circle: 'Circle', full: 'Edge to edge', border: 'Line around the map',
    colors: 'Custom colours', land: 'Paper', water: 'Sea', contour: 'Lines', major: 'Every 5th', textColor: 'Text', resetColors: 'Reset to theme',
    mapTitle: 'The contours', interval: 'Contour interval', auto: (m: number) => `Automatic · ${m} m`, every: (m: number) => `${m} m`,
    weight: 'Line weight', hillshade: 'Hill shading', sea: 'Colour the sea', peak: 'Mark the highest point', marker: 'Marker', pin: 'Pin', heart: 'Heart', dot: 'Dot', none: 'None',
    highest: (m: string) => `Highest point ${m} m`,
    footer: (m: number) => `contours every ${m} m`,
  },
  nl: {
    steps: { place: 'Plaats', text: 'Woorden', style: 'Stijl', map: 'Hoogtelijnen' },
    loading: 'Het land aftasten…', fetching: 'Hoogtes laden…', failed: 'De hoogtegegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placeTitle: 'Jouw plek', placeLead: 'Een berg die je beklom, de vallei waar je opgroeide, een eiland. Reliëf komt het best uit op kaarten van 10 km breed of meer.',
    radius: 'Grootte van de kaart', radiusFmt: (km: number) => `${km < 5 ? (km * 2).toFixed(1).replace('.', ',') : Math.round(km * 2)} km breed`,
    range: (lo: number, hi: number) => `Van ${lo.toLocaleString('nl')} tot ${hi.toLocaleString('nl')} m`,
    textTitle: 'De woorden', textLead: 'Titel en tweede regel volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Onze top', country: 'Tweede regel', showCountry: 'Tweede regel tonen', showCoords: 'Coördinaten tonen', showHigh: 'Hoogste punt tonen',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen kaart', frame: 'Fijne rand rond het ontwerp',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat', shape: 'Vorm van de kaart', rect: 'Rechthoek', circle: 'Cirkel', full: 'Tot de rand', border: 'Lijn rond de kaart',
    colors: 'Eigen kleuren', land: 'Papier', water: 'Zee', contour: 'Lijnen', major: 'Elke 5de', textColor: 'Tekst', resetColors: 'Terug naar thema',
    mapTitle: 'De hoogtelijnen', interval: 'Afstand tussen hoogtelijnen', auto: (m: number) => `Automatisch · ${m} m`, every: (m: number) => `${m} m`,
    weight: 'Lijndikte', hillshade: 'Reliëfschaduw', sea: 'Zee inkleuren', peak: 'Hoogste punt aanduiden', marker: 'Markering', pin: 'Speld', heart: 'Hart', dot: 'Stip', none: 'Geen',
    highest: (m: string) => `Hoogste punt ${m} m`,
    footer: (m: number) => `hoogtelijnen om de ${m} m`,
  },
}

const INTERVALS = [0, 1, 2, 5, 10, 20, 25, 50, 100, 200]

interface TopoOptions {
  elev: Elevation | null; grid: Float32Array | null
  lat: number; lon: number; radius: number
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string
  interval: number; weight: number; hillshade: number; sea: boolean; peak: boolean; marker: Marker
  title: string; subtitle: string; lines: string[]
}

function renderTopo(canvas: HTMLCanvasElement, width: number, height: number, o: TopoOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.elev), idOf(o.grid), o.lat, o.lon, o.radius, o.shape, o.poster, pal, o.font, o.interval, o.weight, o.sea, o.hillshade, o.peak, o.marker])
  drawLayer(ctx, key, W, H, (lc) => {
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const proj = projector(o.lat, o.lon, L.cx, L.cy, L.w / 2 / o.radius)
    if (o.elev && o.grid) {
      drawContours(lc, o.elev, proj, pal, L.unit, { interval: o.interval, majorEvery: 5, weight: o.weight, sea: o.sea, hillshade: o.hillshade, grid: o.grid })
      if (o.peak) { const pk = peakIn(o.elev, proj, L); if (pk && pk.v > 0) drawPeak(lc, pk, L.unit, pal, family) }
    }
    drawMarker(lc, L.cx, L.cy, L.unit * 34, o.marker, pal.accent, pal.land)
  })
  if (o.border) drawMapBorder(ctx, L, pal.contourMajor)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  drawCredit(ctx, L, 'Elevation: Terrain Tiles (Mapzen, AWS)', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Mont Blanc, France', lat: 45.8326, lon: 6.8652, tz: 'Europe/Paris', radius: 12,
    titleText: null as string | null, subtitle: '', countryText: null as string | null, showCountry: true, showCoords: true, showHigh: false,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<MapPalette>,
    interval: 0, weight: 1, hillshade: 0.3, sea: true, peak: true, marker: 'none' as Marker,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const radius = Math.min(80, Math.max(0.5, config.radius))
  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    return bboxAround(config.lat, config.lon, radius * 1.03, radius * (L.h / L.w) * 1.03)
  }, [config.lat, config.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const elev = useElevation(box, SAMPLES)
  const grid = useMemo(() => (elev.data ? smooth(elev.data, 2) : null), [elev.data])
  const lo = elev.data ? Math.round(Math.max(config.sea ? 0 : -Infinity, elev.data.min)) : 0
  const hi = elev.data ? Math.round(elev.data.max) : 0
  const autoInterval = niceInterval(hi - lo, 55)
  const interval = config.interval || autoInterval

  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.paper
  const [city, rest] = useMemo(() => { const [a, ...b] = config.place.split(',').map((s) => s.trim()); return [a, b] as const }, [config.place])
  const options = useMemo((): TopoOptions => ({
    elev: elev.data, grid, lat: config.lat, lon: config.lon, radius,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
    interval, weight: config.weight, hillshade: config.hillshade, sea: config.sea, peak: config.peak, marker: config.marker,
    title: config.titleText ?? city, subtitle: config.subtitle,
    lines: [
      config.showCountry ? (config.countryText ?? rest.join(', ')) : '',
      config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '',
      config.showHigh && elev.data ? t.highest(hi.toLocaleString(lang === 'nl' ? 'nl' : 'en')) : '',
    ],
  }), [elev.data, grid, config, radius, theme, interval, city, rest, lang, hi, t])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderTopo(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderTopo(c, w, h, { ...options, palette: th.palette, font: th.font, hillshade: 0 })
  }, [options])
  const palette = options.palette

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p }))} />
          <Slider label={t.radius} value={radius} min={0.5} max={80} step={0.5} scale="log" onChange={(v) => set('radius', v)} format={(v) => t.radiusFmt(v)} />
          {elev.data && <p className="-mt-2 text-xs tabular-nums text-muted">{t.range(lo, hi)}</p>}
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
          <Field label={t.title}><AutoText value={config.titleText} auto={city} onChange={(v) => set('titleText', v)} maxLength={60} className="field font-display text-lg" /></Field>
          <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
          <Field label={t.country}><AutoText value={config.countryText} auto={rest.join(', ')} onChange={(v) => set('countryText', v)} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showCountry} onChange={(v) => set('showCountry', v)}>{t.showCountry}</Switch>
            <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
            <Switch checked={config.showHigh} onChange={(v) => set('showHigh', v)}>{t.showHigh}</Switch>
          </div>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['map', t.mapOnly]]} /></Field>
          <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: <>
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.styleTitle}</h2>
          <div>
            <span className="eyebrow">{t.theme}</span>
            <ThemeGrid themes={Object.fromEntries(Object.entries(MAP_THEMES).map(([id, th]) => [id, { name: th.name, bg: th.palette.bg }]))} value={config.theme} paper={config.paper}
              onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: MAP_THEMES[id].font, colors: {} }))} drawThumb={elev.data ? drawThumb : null} />
          </div>
          <Field label={t.font}>
            <select value={config.font} onChange={(e) => set('font', e.target.value)} className="field">
              {Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
            </select>
          </Field>
          <Field label={t.format}><PaperSelect value={config.paper} onChange={(v) => set('paper', v)} /></Field>
          <Field label={t.shape}><Segmented value={config.shape} onChange={(v) => set('shape', v)} options={[['rect', t.rect], ['circle', t.circle], ['full', t.full]]} /></Field>
          {config.shape !== 'full' && <Switch checked={config.border} onChange={(v) => set('border', v)}>{t.border}</Switch>}
        </Section>
        <Section title={t.colors}>
          <div className="grid grid-cols-5 gap-2">
            {([['bg', t.land], ['water', t.water], ['contour', t.contour], ['contourMajor', t.major], ['text', t.textColor]] as [keyof MapPalette, string][]).map(([key, name]) => (
              <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
                <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
                  <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      const v = e.target.value
                      const extra: Partial<MapPalette> = key === 'bg' ? { bg: v, land: v } : { [key]: v }
                      setConfig((c) => ({ ...c, colors: { ...c.colors, ...extra } }))
                    }} />
                </span>
                {name}
              </label>
            ))}
          </div>
          {Object.keys(config.colors).length > 0 && <button type="button" onClick={() => set('colors', {})} className="text-xs font-medium text-brass hover:text-ink">{t.resetColors}</button>}
        </Section>
      </>,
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
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <Slider label={t.hillshade} value={config.hillshade} min={0} max={1} step={0.05} onChange={(v) => set('hillshade', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.sea} onChange={(v) => set('sea', v)}>{t.sea}</Switch>
            <Switch checked={config.peak} onChange={(v) => set('peak', v)}>{t.peak}</Switch>
          </div>
          <Field label={t.marker}><Segmented value={config.marker} onChange={(v) => set('marker', v)} options={[['none', t.none], ['pin', t.pin], ['heart', t.heart], ['dot', t.dot]]} /></Field>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!elev.data && !elev.loading} loadingText={t.loading} background={palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'radius', 'titleText', 'subtitle', 'countryText', 'showCountry', 'showCoords', 'showHigh']}
      fileName={`contours-${city.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'Contour map'}
      footer={elev.data ? t.footer(interval) : null}
      status={elev.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : elev.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
