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
import { bboxAround, projector, type Detail, type MapData } from '../map/geo'
import { useMapData } from '../map/hooks'
import { MAP_THEMES, drawLayer, clipToMap, idOf, drawCredit, drawFrame, drawMapBorder, drawMarker, drawStreets, drawText, finish, mapLayout, type MapPalette, type Marker, type Shape } from '../map/render'

const APP_ID = 'city-map'

const STR = {
  en: {
    steps: { place: 'Place', text: 'Words', style: 'Style', map: 'Map' },
    loading: 'Unfolding the map…', fetching: 'Loading the streets…', failed: 'The map data could not be loaded. Try again in a moment.',
    placeTitle: 'Your place', placeLead: 'A home, a first date, a wedding venue. The map is centred on it.',
    radius: 'Map size', radiusFmt: (km: number) => `${(km * 2).toFixed(km < 2.5 ? 1 : 0)} km across`,
    detailNote: { full: 'Every street and footpath.', streets: 'Streets; footpaths left out at this size.', major: 'Main roads only at this size.' } as Record<Detail, string>,
    textTitle: 'The words', textLead: 'Title and second line follow the place until you change them. An emptied field is left off the design.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Where it all began', country: 'Second line', showCountry: 'Show second line', showCoords: 'Show coordinates',
    layout: 'Layout', poster: 'With text', mapOnly: 'Map only', frame: 'Fine border around the design',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format', shape: 'Map shape', rect: 'Rectangle', circle: 'Circle', full: 'Edge to edge', border: 'Line around the map',
    colors: 'Custom colours', land: 'Paper', water: 'Water', road: 'Streets', textColor: 'Text', accent: 'Marker', resetColors: 'Reset to theme',
    mapTitle: 'The map', water2: 'Water', green: 'Parks & woods', rails: 'Railways', paths: 'Footpaths & small roads', buildings: 'Buildings', buildingsNote: 'Buildings show on maps up to 4 km across.',
    weight: 'Line weight', marker: 'Marker', pin: 'Pin', heart: 'Heart', dot: 'Dot', none: 'None',
    footer: (n: number) => `${n.toLocaleString('en')} streets`,
  },
  nl: {
    steps: { place: 'Plaats', text: 'Woorden', style: 'Stijl', map: 'Kaart' },
    loading: 'De kaart openvouwen…', fetching: 'Straten laden…', failed: 'De kaartgegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placeTitle: 'Jouw plek', placeLead: 'Een thuis, een eerste date, een trouwlocatie. De kaart staat erop gecentreerd.',
    radius: 'Grootte van de kaart', radiusFmt: (km: number) => `${(km * 2).toFixed(km < 2.5 ? 1 : 0).replace('.', ',')} km breed`,
    detailNote: { full: 'Elke straat en elk voetpad.', streets: 'Straten; voetpaden vallen weg op deze grootte.', major: 'Alleen hoofdwegen op deze grootte.' } as Record<Detail, string>,
    textTitle: 'De woorden', textLead: 'Titel en tweede regel volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Waar het allemaal begon', country: 'Tweede regel', showCountry: 'Tweede regel tonen', showCoords: 'Coördinaten tonen',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen kaart', frame: 'Fijne rand rond het ontwerp',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat', shape: 'Vorm van de kaart', rect: 'Rechthoek', circle: 'Cirkel', full: 'Tot de rand', border: 'Lijn rond de kaart',
    colors: 'Eigen kleuren', land: 'Papier', water: 'Water', road: 'Straten', textColor: 'Tekst', accent: 'Markering', resetColors: 'Terug naar thema',
    mapTitle: 'De kaart', water2: 'Water', green: 'Parken en bossen', rails: 'Spoorwegen', paths: 'Voetpaden en kleine wegen', buildings: 'Gebouwen', buildingsNote: 'Gebouwen verschijnen op kaarten tot 4 km breed.',
    weight: 'Lijndikte', marker: 'Markering', pin: 'Speld', heart: 'Hart', dot: 'Stip', none: 'Geen',
    footer: (n: number) => `${n.toLocaleString('nl')} straten`,
  },
}

const detailFor = (r: number): Detail => (r <= 2.5 ? 'full' : r <= 7 ? 'streets' : 'major')

interface CityOptions {
  data: MapData | null
  lat: number; lon: number; radius: number
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string
  water: boolean; green: boolean; rails: boolean; paths: boolean; buildings: boolean; weight: number; marker: Marker
  title: string; subtitle: string; lines: string[]
}

function renderCity(canvas: HTMLCanvasElement, width: number, height: number, o: CityOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.data), o.lat, o.lon, o.radius, o.shape, o.poster, pal, o.water, o.green, o.rails, o.paths, o.buildings, o.weight, o.marker])
  drawLayer(ctx, key, W, H, (lc) => {
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const proj = projector(o.lat, o.lon, L.cx, L.cy, L.w / 2 / o.radius)
    // denser maps (more km across) get finer lines
    const density = Math.max(0.5, Math.min(1.35, (2.5 / o.radius) ** 0.3))
    if (o.data) drawStreets(lc, o.data, proj, pal, L.unit, { water: o.water, green: o.green, rails: o.rails, buildings: o.buildings, paths: o.paths, weight: o.weight * density })
    drawMarker(lc, L.cx, L.cy, L.unit * 34, o.marker, pal.accent, pal.land)
  })
  if (o.border) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  drawCredit(ctx, L, '© OpenStreetMap contributors', o.poster || o.shape !== 'full' ? pal.text : pal.road, (FONTS[o.font] ?? FONTS.montserrat).body)
  finish(ctx, W, H, o.font, watermark)
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Brussels, Belgium', lat: 50.8467, lon: 4.3525, tz: 'Europe/Brussels', radius: 2,
    titleText: null as string | null, subtitle: '', countryText: null as string | null, showCountry: true, showCoords: true,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    water: true, green: true, rails: true, paths: true, buildings: false, weight: 1, marker: 'pin' as Marker,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const radius = Math.min(15, Math.max(0.15, config.radius))
  const detail = detailFor(radius)
  const buildings = config.buildings && radius <= 2
  // fetch the box the map area actually shows (its aspect follows the paper and layout)
  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    return bboxAround(config.lat, config.lon, radius * 1.03, radius * (L.h / L.w) * 1.03)
  }, [config.lat, config.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const map = useMapData(box, detail)

  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const [city, rest] = useMemo(() => { const [a, ...b] = config.place.split(',').map((s) => s.trim()); return [a, b] as const }, [config.place])
  const options = useMemo((): CityOptions => ({
    data: map.data, lat: config.lat, lon: config.lon, radius,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
    water: config.water, green: config.green, rails: config.rails, paths: config.paths, buildings, weight: config.weight, marker: config.marker,
    title: config.titleText ?? city, subtitle: config.subtitle,
    lines: [
      config.showCountry ? (config.countryText ?? rest.join(', ')) : '',
      config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '',
    ],
  }), [map.data, config, radius, buildings, theme, city, rest, lang])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderCity(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderCity(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const palette = options.palette
  const streets = map.data ? Object.values(map.data.roads).reduce((n, l) => n + l.length, 0) : 0

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p }))} />
          <Slider label={t.radius} value={radius} min={0.15} max={15} step={0.05} scale="log" onChange={(v) => set('radius', v)} format={(v) => t.radiusFmt(v)} />
          <p className="-mt-2 text-xs text-muted">{t.detailNote[detail]}</p>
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
              onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: MAP_THEMES[id].font, colors: {} }))} drawThumb={map.data ? drawThumb : null} />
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
            {([['bg', t.land], ['water', t.water], ['road', t.road], ['text', t.textColor], ['accent', t.accent]] as [keyof MapPalette, string][]).map(([key, name]) => (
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
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.water} onChange={(v) => set('water', v)}>{t.water2}</Switch>
            <Switch checked={config.green} onChange={(v) => set('green', v)}>{t.green}</Switch>
            <Switch checked={config.rails} onChange={(v) => set('rails', v)}>{t.rails}</Switch>
            <Switch checked={config.paths} onChange={(v) => set('paths', v)}>{t.paths}</Switch>
            <Switch checked={config.buildings} onChange={(v) => set('buildings', v)}>{t.buildings}</Switch>
          </div>
          {config.buildings && radius > 2 && <p className="-mt-2 text-xs text-muted">{t.buildingsNote}</p>}
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <Field label={t.marker}><Segmented value={config.marker} onChange={(v) => set('marker', v)} options={[['pin', t.pin], ['heart', t.heart], ['dot', t.dot], ['none', t.none]]} /></Field>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!map.data && !map.loading} loadingText={t.loading} background={palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'radius', 'titleText', 'subtitle', 'countryText', 'showCountry', 'showCoords']}
      fileName={`city-map-${city.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'City map'}
      footer={map.data ? t.footer(streets) : null}
      status={map.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : map.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
