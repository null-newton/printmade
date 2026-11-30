import { useCallback, useMemo } from 'react'
import { AlertTriangle, ArrowUpDown, Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { PAPERS } from '../print'
import { allTimeZones, dms } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround } from '../map/geo'
import { useMapData } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep, PresetChips } from '../map/ui'
import { splitPlace } from '../map/format'
import { AIRPORTS } from './airports'
import { distanceKm, fitFlight, renderFlight, type End, type FlightOptions } from './render'

const APP_ID = 'flight'

const STR = {
  en: {
    steps: { route: 'Flight', text: 'Words', style: 'Style', map: 'Map' },
    loading: 'Boarding…', fetching: 'Loading the map…', failed: 'The map data could not be loaded. Try again in a moment.',
    routeTitle: 'Your flight', routeLead: 'Two cities and the line between them: for long-distance love, a move abroad or a first trip together. Or one airport, drawn as a runway diagram.',
    mode: 'Poster', flight: 'Flight path', runway: 'Runway diagram',
    from: 'From', to: 'To', swap: 'Swap', code: 'Code', codePh: 'e.g. AMS', name: 'Name', other: 'Or any place',
    airport: 'Airport', size: 'Map size', sizeFmt: (km: number) => `${(km * 2).toFixed(1)} km across`, runwayLead: 'Runways, taxiways and aprons from OpenStreetMap.',
    apart: (d: string) => `${d} apart`,
    textLead: 'Title and lines follow the cities until you change them. An emptied field is left off the design.',
    subtitlePh: 'Distance means so little when someone means so much', line1: 'First line', line2: 'Second line', units: 'Distance in', km: 'Kilometres', mi: 'Miles',
    mapTitle: 'The map', surroundings: 'Roads around', graticule: 'Latitude & longitude lines', plane: 'Aeroplane on the line', dashed: 'Dashed line', weight: 'Line weight',
    runwaysTitle: (n: number) => `${n} runway${n === 1 ? '' : 's'}`,
  },
  nl: {
    steps: { route: 'Vlucht', text: 'Woorden', style: 'Stijl', map: 'Kaart' },
    loading: 'Instappen…', fetching: 'Kaart laden…', failed: 'De kaartgegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    routeTitle: 'Jullie vlucht', routeLead: 'Twee steden en de lijn ertussen: voor een liefde op afstand, een verhuis naar het buitenland of een eerste reis samen. Of één luchthaven, getekend als baanplan.',
    mode: 'Poster', flight: 'Vluchtlijn', runway: 'Baanplan',
    from: 'Van', to: 'Naar', swap: 'Omwisselen', code: 'Code', codePh: 'bv. AMS', name: 'Naam', other: 'Of eender welke plek',
    airport: 'Luchthaven', size: 'Grootte van de kaart', sizeFmt: (km: number) => `${(km * 2).toFixed(1).replace('.', ',')} km breed`, runwayLead: 'Start- en landingsbanen, taxibanen en platformen uit OpenStreetMap.',
    apart: (d: string) => `${d} van elkaar`,
    textLead: 'Titel en regels volgen de steden tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Afstand betekent zo weinig als iemand zoveel betekent', line1: 'Eerste regel', line2: 'Tweede regel', units: 'Afstand in', km: 'Kilometer', mi: 'Mijl',
    mapTitle: 'De kaart', surroundings: 'Wegen errond', graticule: 'Breedte- en lengtelijnen', plane: 'Vliegtuigje op de lijn', dashed: 'Stippellijn', weight: 'Lijndikte',
    runwaysTitle: (n: number) => `${n} ${n === 1 ? 'baan' : 'banen'}`,
  },
}

const endOf = (code: string): End => {
  const a = AIRPORTS.find((x) => x.code === code)!
  return { place: a.city, lat: a.lat, lon: a.lon, code: a.code, name: a.city }
}

function EndPicker({ label, value, onChange, zones }: { label: string; value: End; onChange: (e: End) => void; zones: string[] }) {
  const t = useT(STR)
  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <span className="eyebrow">{label}</span>
      <div className="mt-2 grid grid-cols-[5.5rem_1fr] gap-2">
        <input value={value.code} onChange={(e) => onChange({ ...value, code: e.target.value.toUpperCase().slice(0, 5) })} placeholder={t.codePh} aria-label={t.code} className="field font-semibold tracking-wider" />
        <input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder={t.name} aria-label={t.name} maxLength={40} className="field" />
      </div>
      <select value={AIRPORTS.find((a) => a.code === value.code && Math.abs(a.lat - value.lat) < 0.2)?.code ?? ''} onChange={(e) => e.target.value && onChange(endOf(e.target.value))} className="field mt-2">
        <option value="">{t.other}…</option>
        {AIRPORTS.map((a) => <option key={a.id} value={a.code}>{a.code} · {a.city}</option>)}
      </select>
      <div className="mt-2"><PlaceSearch value={{ place: value.place, lat: value.lat, lon: value.lon, tz: 'UTC' }} zones={zones}
        onPick={(p) => onChange({ place: p.place, lat: p.lat, lon: p.lon, code: '', name: splitPlace(p.place)[0] })} /></div>
    </div>
  )
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    mode: 'flight' as FlightOptions['mode'],
    from: endOf('AMS'), to: endOf('JFK'), units: 'km' as 'km' | 'mi',
    airportId: 'ams', airport: { place: 'Amsterdam Airport Schiphol', lat: 52.3105, lon: 4.7683, radius: 4.6, code: 'AMS' },
    titleText: null as string | null, subtitle: '', line1Text: null as string | null, line2Text: null as string | null,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    surroundings: false, graticule: true, plane: true, dashed: false, weight: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const flight = config.mode === 'flight'
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const radius = Math.min(12, Math.max(0.8, config.airport.radius))

  const box = useMemo(() => {
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    if (!flight) return bboxAround(config.airport.lat, config.airport.lon, radius * 1.03, radius * (L.h / L.w) * 1.03)
    const f = fitFlight(config.from, config.to, L)
    return bboxAround(f.lat, f.lon, f.halfW * 1.03, Math.min(9000, f.halfH * 1.03))
  }, [flight, config.from, config.to, config.airport.lat, config.airport.lon, radius, paper.w, paper.h, config.shape, config.layout])
  const data = useMapData(box, flight ? 'major' : 'streets')

  const km = distanceKm(config.from, config.to)
  const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
  const dist = config.units === 'mi' ? `${Math.round(km / 1.609344).toLocaleString(locale)} mi` : `${Math.round(km).toLocaleString(locale)} km`
  const nRunways = useMemo(() => new Set((data.data?.runways ?? []).map((r) => r.ref).filter(Boolean)).size, [data.data])
  const coords = (lat: number, lon: number) => `${dms(lat, 'N', lang === 'nl' ? 'Z' : 'S')}  ${dms(lon, lang === 'nl' ? 'O' : 'E', 'W')}`
  const ap = AIRPORTS.find((a) => a.id === config.airportId)
  const autoTitle = flight ? `${config.from.name} — ${config.to.name}` : (config.airport.code || splitPlace(config.airport.place)[0])
  const autoLine1 = flight ? t.apart(dist) : (ap?.name ?? config.airport.place)
  const autoLine2 = flight ? [config.from.code, config.to.code].every(Boolean) ? `${config.from.code} → ${config.to.code}` : '' : [coords(config.airport.lat, config.airport.lon), nRunways ? t.runwaysTitle(nRunways) : ''].filter(Boolean).join('  ·  ')

  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const options = useMemo((): FlightOptions => ({
    mode: config.mode, from: config.from, to: config.to, airport: { ...config.airport, radius }, data: data.data,
    surroundings: config.surroundings, graticule: config.graticule, plane: config.plane, dashed: config.dashed,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font, weight: config.weight,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.line1Text ?? autoLine1, config.line2Text ?? autoLine2],
  }), [config, radius, data.data, theme, autoTitle, autoLine1, autoLine2])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderFlight(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderFlight(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])
  const reset = { titleText: null, line1Text: null, line2Text: null }

  const steps = [
    {
      id: 'route', label: t.steps.route, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.routeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.routeLead}</p>
          </div>
          <Field label={t.mode}><Segmented value={config.mode} onChange={(v) => setConfig((c) => ({ ...c, mode: v, ...reset, graticule: v === 'flight' ? c.graticule : false }))} options={[['flight', t.flight], ['runway', t.runway]]} /></Field>
          {flight ? <>
            <EndPicker label={t.from} value={config.from} zones={zones} onChange={(e) => setConfig((c) => ({ ...c, from: e, ...reset }))} />
            <button type="button" onClick={() => setConfig((c) => ({ ...c, from: c.to, to: c.from, ...reset }))} className="mx-auto -my-2 flex items-center gap-1.5 text-xs font-medium text-brass hover:text-ink"><ArrowUpDown className="size-3.5" />{t.swap}</button>
            <EndPicker label={t.to} value={config.to} zones={zones} onChange={(e) => setConfig((c) => ({ ...c, to: e, ...reset }))} />
            <p className="text-sm tabular-nums text-muted">{t.apart(dist)}</p>
            <Field label={t.units}><Segmented value={config.units} onChange={(v) => setConfig((c) => ({ ...c, units: v, line1Text: null }))} options={[['km', t.km], ['mi', t.mi]]} /></Field>
          </> : <>
            <p className="text-sm text-muted">{t.runwayLead}</p>
            <PresetChips items={AIRPORTS.map((a) => ({ ...a, name: a.code }))} value={config.airportId}
              onPick={(a) => setConfig((c) => ({ ...c, airportId: a.id, airport: { place: a.city, lat: a.lat, lon: a.lon, radius: a.radius, code: a.code }, ...reset }))} />
            <div>
              <span className="eyebrow">{t.other}</span>
              <div className="mt-1.5"><PlaceSearch value={{ ...config.airport, tz: 'UTC' }} zones={zones}
                onPick={(p) => setConfig((c) => ({ ...c, airportId: '', airport: { ...c.airport, place: p.place, lat: p.lat, lon: p.lon, code: '' }, ...reset }))} /></div>
            </div>
            <Slider label={t.size} value={radius} min={0.8} max={12} step={0.1} scale="log" onChange={(v) => setConfig((c) => ({ ...c, airport: { ...c.airport, radius: v } }))} format={(v) => t.sizeFmt(v)} />
          </>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={flight ? t.subtitlePh : undefined}>
          <Field label={t.line1}><AutoText value={config.line1Text} auto={autoLine1} onChange={(v) => set('line1Text', v)} /></Field>
          <Field label={t.line2}><AutoText value={config.line2Text} auto={autoLine2} onChange={(v) => set('line2Text', v)} /></Field>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={data.data ? drawThumb : null}
          colorKeys={['bg', 'water', 'road', 'accent', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.surroundings} onChange={(v) => set('surroundings', v)}>{t.surroundings}</Switch>
            {flight && <>
              <Switch checked={config.graticule} onChange={(v) => set('graticule', v)}>{t.graticule}</Switch>
              <Switch checked={config.plane} onChange={(v) => set('plane', v)}>{t.plane}</Switch>
              <Switch checked={config.dashed} onChange={(v) => set('dashed', v)}>{t.dashed}</Switch>
            </>}
          </div>
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!!data.data && !data.loading} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['mode', 'from', 'to', 'units', 'airportId', 'airport', 'titleText', 'subtitle', 'line1Text', 'line2Text']}
      fileName={`${flight ? 'flight' : 'runways'}-${autoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'map'}`} pdfTitle={options.title || 'Flight'}
      footer={flight ? t.apart(dist) : autoLine2}
      status={data.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : data.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
