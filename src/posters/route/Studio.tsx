import { useCallback, useMemo, useRef, useState } from 'react'
import { AlertTriangle, FileUp, Loader2, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PAPERS } from '../print'
import { FONTS } from '../star-map/render'
import { PaperSelect, PosterStudio, ThemeGrid, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { EARTH_R, bboxAround, boxSizeKm, mercY, niceInterval, parseGpx, projector, smooth, trackBox, trackFrom, type Detail, type Elevation, type MapData, type Track } from '../map/geo'
import { useElevation, useMapData } from '../map/hooks'
import { MAP_THEMES, cachedLayer, clipToMap, idOf, drawContours, drawCredit, drawFrame, drawMapBorder, drawProfile, drawRoute, drawStreets, drawText, finish, mapLayout, type MapPalette, type Shape } from '../map/render'

const APP_ID = 'route'

const STR = {
  en: {
    steps: { route: 'Route', text: 'Words', style: 'Style', map: 'Map' },
    loading: 'Retracing your steps…', fetchingStreets: 'Loading the streets…', fetchingElevation: 'Loading elevation…', failed: 'The map data could not be loaded. Try again in a moment.',
    routeTitle: 'Your route', routeLead: 'A marathon, a long ride, a hike, a road trip. Export the activity as GPX from Strava, Garmin, Komoot or your watch app and drop it here.',
    upload: 'Choose a GPX file', drop: 'or drop it here', demo: 'Showing a demo route until you add yours.', badFile: 'That file has no track or route points.', remove: 'Remove route',
    distance: 'Distance', gain: 'Climb', duration: 'Time', high: 'Highest point', start: 'Started',
    units: 'Units', km: 'Kilometres', mi: 'Miles',
    textTitle: 'The words', textLead: 'Title and date line come from your GPX file until you change them. An emptied field is left off the poster.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'First marathon', when: 'Date line', whenPh: 'e.g. Brussels Marathon · 1 October 2026',
    showWhen: 'Show date line', showStats: 'Show distance, climb & time',
    layout: 'Layout', poster: 'With text', mapOnly: 'Map only', frame: 'Fine border on the poster',
    styleTitle: 'The look', theme: 'Theme', font: 'Typeface', format: 'Format', shape: 'Map shape', rect: 'Rectangle', circle: 'Circle', full: 'Edge to edge', border: 'Line around the map',
    colors: 'Custom colours', land: 'Paper', water: 'Water', lines: 'Map lines', route: 'Route', textColor: 'Text', resetColors: 'Reset to theme',
    mapTitle: 'The map', background: 'Background', contours: 'Contours', streets: 'Streets', plain: 'Plain',
    tooBig: 'This route is too large for a street map; showing contours.', profile: 'Elevation profile', markers: 'Start & finish markers',
    routeWidth: 'Route width', weight: 'Background lines',
    defaultTitle: 'My route',
  },
  nl: {
    steps: { route: 'Route', text: 'Woorden', style: 'Stijl', map: 'Kaart' },
    loading: 'Je stappen natrekken…', fetchingStreets: 'Straten laden…', fetchingElevation: 'Hoogtes laden…', failed: 'De kaartgegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    routeTitle: 'Jouw route', routeLead: 'Een marathon, een lange rit, een wandeling, een roadtrip. Exporteer de activiteit als GPX uit Strava, Garmin, Komoot of de app van je horloge en zet ze hier neer.',
    upload: 'Kies een GPX-bestand', drop: 'of sleep het hierheen', demo: 'Je ziet een voorbeeldroute tot je de jouwe toevoegt.', badFile: 'Dat bestand bevat geen route- of trackpunten.', remove: 'Route verwijderen',
    distance: 'Afstand', gain: 'Klimmen', duration: 'Tijd', high: 'Hoogste punt', start: 'Gestart',
    units: 'Eenheden', km: 'Kilometer', mi: 'Mijl',
    textTitle: 'De woorden', textLead: 'Titel en datumregel komen uit je GPX-bestand tot je ze aanpast. Een leeggemaakt veld komt niet op de poster.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Eerste marathon', when: 'Datumregel', whenPh: 'bv. Marathon van Brussel · 1 oktober 2026',
    showWhen: 'Datumregel tonen', showStats: 'Afstand, klimmen en tijd tonen',
    layout: 'Opmaak', poster: 'Met tekst', mapOnly: 'Alleen kaart', frame: 'Fijne rand op de poster',
    styleTitle: 'De look', theme: 'Thema', font: 'Lettertype', format: 'Formaat', shape: 'Vorm van de kaart', rect: 'Rechthoek', circle: 'Cirkel', full: 'Tot de rand', border: 'Lijn rond de kaart',
    colors: 'Eigen kleuren', land: 'Papier', water: 'Water', lines: 'Kaartlijnen', route: 'Route', textColor: 'Tekst', resetColors: 'Terug naar thema',
    mapTitle: 'De kaart', background: 'Achtergrond', contours: 'Hoogtelijnen', streets: 'Straten', plain: 'Leeg',
    tooBig: 'Deze route is te groot voor een stratenkaart; hoogtelijnen worden getoond.', profile: 'Hoogteprofiel', markers: 'Start- en finishpunt',
    routeWidth: 'Dikte van de route', weight: 'Achtergrondlijnen',
    defaultTitle: 'Mijn route',
  },
}

/** A made-up loop through the Sonian Forest so the poster isn't empty before an upload. */
function demoTrack(): Track {
  const raw: { lat: number; lon: number; ele: number; time: number }[] = []
  const n = 420, t0 = Date.UTC(2026, 8, 13, 7, 30)
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 2.3 + 0.55 * Math.sin(3 * a + 0.6) + 0.25 * Math.sin(7 * a)
    raw.push({ lat: 50.79 + (r * Math.cos(a)) / 111.32, lon: 4.41 + (1.25 * r * Math.sin(a)) / (111.32 * Math.cos(50.79 * Math.PI / 180)),
      ele: 95 + 28 * Math.sin(2 * a + 1) + 9 * Math.sin(5 * a), time: t0 + i * 9_500 })
  }
  return trackFrom(raw, 'Sonian Forest loop')
}

const detailFor = (halfKm: number): Detail | null => (halfKm <= 2.5 ? 'full' : halfKm <= 8 ? 'streets' : halfKm <= 30 ? 'major' : null)

function fmtDuration(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

interface RouteOptions {
  track: Track
  streets: MapData | null; elev: Elevation | null; grid: Float32Array | null
  background: 'contours' | 'streets' | 'plain'
  shape: Shape; poster: boolean; frame: boolean; border: boolean; profile: boolean; markers: boolean
  palette: MapPalette; font: string; routeWidth: number; weight: number; interval: number
  title: string; subtitle: string; lines: string[]
}

/** Centre and scale that fit the track into a map area. */
function fit(track: Track, L: { w: number; h: number }) {
  const b = trackBox(track)
  const size = boxSizeKm(b)
  const pxPerKm = Math.min(L.w / size.w, L.h / size.h)
  const my = (mercY(b.n) + mercY(b.s)) / 2
  const lat = (2 * Math.atan(Math.exp(my / EARTH_R)) - Math.PI / 2) * 180 / Math.PI
  return { lat, lon: (b.w + b.e) / 2, pxPerKm, halfW: L.w / 2 / pxPerKm, halfH: L.h / 2 / pxPerKm }
}

function renderRoute(canvas: HTMLCanvasElement, width: number, height: number, o: RouteOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const hasEle = o.track.maxEle !== null
  const L = mapLayout(W, H, o.shape, o.poster, o.profile && hasEle)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.track), idOf(o.streets), idOf(o.elev), o.background, o.shape, o.poster, o.profile, pal, o.routeWidth, o.weight, o.interval, o.markers])
  ctx.drawImage(cachedLayer(key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const f = fit(o.track, L)
    const proj = projector(f.lat, f.lon, L.cx, L.cy, f.pxPerKm)
    if (o.background === 'streets' && o.streets) {
      drawStreets(lc, o.streets, proj, { ...pal, road: pal.minor }, L.unit, { water: true, green: true, rails: false, buildings: false, paths: true, weight: 0.7 * o.weight })
    } else if (o.background === 'contours' && o.elev && o.grid) {
      drawContours(lc, o.elev, proj, pal, L.unit, { interval: o.interval, majorEvery: 5, weight: 0.8 * o.weight, sea: true, hillshade: 0, grid: o.grid })
    }
    drawRoute(lc, o.track, proj, pal, L.unit, o.routeWidth, o.markers)
    lc.restore()
    if (L.profile) drawProfile(lc, o.track, L.profile, pal, L.unit, family)
  }), 0, 0)
  if (o.border) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  if (o.background !== 'plain') drawCredit(ctx, L, o.background === 'streets' ? '© OpenStreetMap contributors' : 'Elevation: Terrain Tiles (Mapzen, AWS)', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    track: null as Track | null,
    units: 'km' as 'km' | 'mi',
    titleText: null as string | null, subtitle: '', whenText: null as string | null, showWhen: true, showStats: true,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    background: 'contours' as RouteOptions['background'], profile: true, markers: true, routeWidth: 1, weight: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const [badFile, setBadFile] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const demo = useMemo(() => demoTrack(), [])
  const track = config.track ?? demo
  const paper = PAPERS[config.paper] ?? PAPERS.a3

  // the ground area the map shows, for fetching its background
  const view = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster', config.profile && track.maxEle !== null)
    return fit(track, L)
  }, [track, paper.w, paper.h, config.shape, config.layout, config.profile])
  const box = useMemo(() => bboxAround(view.lat, view.lon, view.halfW * 1.03, view.halfH * 1.03), [view])
  const detail = detailFor(Math.max(view.halfW, view.halfH))
  const background = config.background === 'streets' && !detail ? 'contours' : config.background
  const streets = useMapData(background === 'streets' ? box : null, detail ?? 'major')
  const elev = useElevation(background === 'contours' ? box : null, 420)
  const grid = useMemo(() => (elev.data ? smooth(elev.data, 3) : null), [elev.data])
  const interval = elev.data ? Math.max(5, niceInterval(elev.data.max - Math.max(0, elev.data.min), 24)) : 10

  const mi = config.units === 'mi'
  const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
  const dist = mi ? `${(track.distance / 1609.344).toLocaleString(locale, { maximumFractionDigits: 1 })} mi` : `${(track.distance / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`
  const gain = mi ? `${Math.round(track.gain * 3.28084).toLocaleString(locale)} ft` : `${Math.round(track.gain).toLocaleString(locale)} m`
  const statLine = [dist, track.maxEle !== null ? `↑ ${gain}` : '', track.duration ? fmtDuration(track.duration) : ''].filter(Boolean).join(' · ')
  const startText = track.start ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(track.start) : ''

  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const options = useMemo((): RouteOptions => ({
    track, streets: streets.data, elev: elev.data, grid, background,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border, profile: config.profile, markers: config.markers,
    palette: { ...theme.palette, ...config.colors }, font: config.font, routeWidth: config.routeWidth, weight: config.weight, interval,
    title: config.titleText ?? (track.name || t.defaultTitle), subtitle: config.subtitle,
    lines: [config.showWhen ? (config.whenText ?? startText) : '', config.showStats ? statLine : ''],
  }), [track, streets.data, elev.data, grid, background, config, theme, interval, t.defaultTitle, startText, statLine])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderRoute(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderRoute(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])
  const palette = options.palette

  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const tr = parseGpx(await file.text(), file.name.replace(/\.gpx$/i, '').replace(/[_-]+/g, ' '))
      setBadFile(false)
      setConfig((c) => ({ ...c, track: tr, titleText: null, whenText: null }))
    } catch { setBadFile(true) }
  }

  const loadingBg = background === 'streets' ? streets : background === 'contours' ? elev : null
  const statRows: [string, string][] = [
    [t.distance, dist],
    ...(track.maxEle !== null ? [[t.gain, gain], [t.high, mi ? `${Math.round(track.maxEle * 3.28084).toLocaleString(locale)} ft` : `${Math.round(track.maxEle).toLocaleString(locale)} m`]] as [string, string][] : []),
    ...(track.duration ? [[t.duration, fmtDuration(track.duration)]] as [string, string][] : []),
    ...(startText ? [[t.start, startText]] as [string, string][] : []),
  ]

  const steps = [
    {
      id: 'route', label: t.steps.route, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.routeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.routeLead}</p>
          </div>
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]) }}
            className={`rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? 'border-ink bg-paper' : 'border-line bg-white'}`}>
            <input ref={fileRef} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ink"><FileUp className="size-4" />{t.upload}</button>
            <p className="mt-2 text-xs text-muted">{t.drop}</p>
          </div>
          {badFile && <p className="text-sm text-rose-700">{t.badFile}</p>}
          {config.track ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-medium">{config.track.name}</span>
              <button type="button" onClick={() => set('track', null)} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.remove}</button>
            </div>
          ) : <p className="text-xs text-muted">{t.demo}</p>}
          <ul className="divide-y divide-line rounded-xl border border-line bg-white px-4 text-sm">
            {statRows.map(([k, v]) => <li key={k} className="flex items-baseline justify-between gap-3 py-2"><span className="font-medium">{k}</span><span className="tabular-nums text-muted">{v}</span></li>)}
          </ul>
          <Field label={t.units}><Segmented value={config.units} onChange={(v) => set('units', v)} options={[['km', t.km], ['mi', t.mi]]} /></Field>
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
          <Field label={t.title}><AutoText value={config.titleText} auto={track.name || t.defaultTitle} onChange={(v) => set('titleText', v)} maxLength={60} className="field font-display text-lg" /></Field>
          <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
          <Field label={t.when}><AutoText value={config.whenText} auto={startText} onChange={(v) => set('whenText', v)} placeholder={t.whenPh} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showWhen} onChange={(v) => set('showWhen', v)}>{t.showWhen}</Switch>
            <Switch checked={config.showStats} onChange={(v) => set('showStats', v)}>{t.showStats}</Switch>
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
              onPick={(id) => setConfig((c) => ({ ...c, theme: id, font: MAP_THEMES[id].font, colors: {} }))} drawThumb={drawThumb} />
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
            {([['bg', t.land], ['accent', t.route], ['minor', t.lines], ['water', t.water], ['text', t.textColor]] as [keyof MapPalette, string][]).map(([key, name]) => (
              <label key={key} className="flex cursor-pointer flex-col items-center gap-1.5 text-[11px] text-muted">
                <span className="relative block size-11 overflow-hidden rounded-full ring-1 ring-line" style={{ background: palette[key] }}>
                  <input type="color" value={palette[key]} className="absolute inset-0 size-full cursor-pointer opacity-0"
                    onChange={(e) => {
                      const v = e.target.value
                      const extra: Partial<MapPalette> = key === 'bg' ? { bg: v, land: v } : key === 'minor' ? { minor: v, contour: v } : { [key]: v }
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
          <Field label={t.background} hint={config.background === 'streets' && !detail ? t.tooBig : undefined}>
            <Segmented value={config.background} onChange={(v) => set('background', v)} options={[['contours', t.contours], ['streets', t.streets], ['plain', t.plain]]} />
          </Field>
          <Slider label={t.routeWidth} value={config.routeWidth} min={0.4} max={2.5} step={0.05} onChange={(v) => set('routeWidth', v)} format={(v) => `${Math.round(v * 100)}%`} />
          {background !== 'plain' && <Slider label={t.weight} value={config.weight} min={0.3} max={2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {track.maxEle !== null && <Switch checked={config.profile} onChange={(v) => set('profile', v)}>{t.profile}</Switch>}
            <Switch checked={config.markers} onChange={(v) => set('markers', v)}>{t.markers}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!loadingBg || (!!loadingBg.data && !loadingBg.loading)} loadingText={t.loading} background={palette.bg}
      momentKeys={['track', 'titleText', 'subtitle', 'whenText', 'showWhen', 'showStats']}
      fileName={`route-${(options.title || 'route').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} pdfTitle={options.title || 'Route'}
      footer={statLine}
      status={loadingBg?.loading ? <><Loader2 className="size-3.5 animate-spin" />{background === 'streets' ? t.fetchingStreets : t.fetchingElevation}</> : loadingBg?.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
