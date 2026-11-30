import { useCallback, useMemo, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Loader2, Plus, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { PAPERS } from '../print'
import { allTimeZones } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround, type Detail } from '../map/geo'
import { useMapData, useMapDataList } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Marker, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep } from '../map/ui'
import { splitPlace } from '../map/format'
import { fitHomes, renderPlaces, type Home, type PlacesOptions } from './render'

const APP_ID = 'places'
const MAX = 9

const STR = {
  en: {
    steps: { places: 'Places', text: 'Words', style: 'Style', map: 'Map' },
    loading: 'Packing the boxes…', fetching: 'Loading the maps…', failed: 'The map data could not be loaded. Try again in a moment.',
    placesTitle: 'Your places', placesLead: 'Every home, city or country you have lived in, in order. Give each one a name and its years.',
    add: 'Add a place', remove: 'Remove', up: 'Move up', down: 'Move down', name: 'Name', years: 'Years', yearsPh: '2016 – 2020', full: `At most ${MAX} places.`,
    textLead: 'The title is yours to write; the line below lists the places until you change it. An emptied field is left off the design.',
    defaultTitle: 'Places we called home', subtitlePh: 'Our story so far', listLine: 'Places line',
    mapTitle: 'The map', layout: 'Show as', one: 'One map', grid: 'A map each',
    connect: 'Join the places', none: 'No', line: 'Straight', arc: 'Curved',
    marker: 'Marker', pin: 'Pin', heart: 'Heart', dot: 'Dot', numbers: 'Number the places', labels: 'Names on the map',
    tileShape: 'Little maps', circle: 'Circles', square: 'Squares', tileKm: 'Area around each place', km: (v: number) => `${(v * 2).toFixed(1)} km across`,
    weight: 'Line weight',
  },
  nl: {
    steps: { places: 'Plaatsen', text: 'Woorden', style: 'Stijl', map: 'Kaart' },
    loading: 'Dozen inpakken…', fetching: 'Kaarten laden…', failed: 'De kaartgegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    placesTitle: 'Jullie plekken', placesLead: 'Elk huis, elke stad of elk land waar je woonde, op volgorde. Geef elk een naam en de jaren.',
    add: 'Plaats toevoegen', remove: 'Verwijderen', up: 'Omhoog', down: 'Omlaag', name: 'Naam', years: 'Jaren', yearsPh: '2016 – 2020', full: `Hoogstens ${MAX} plaatsen.`,
    textLead: 'De titel schrijf je zelf; de regel eronder somt de plaatsen op tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    defaultTitle: 'Waar we thuis waren', subtitlePh: 'Ons verhaal tot nu', listLine: 'Regel met plaatsen',
    mapTitle: 'De kaart', layout: 'Tonen als', one: 'Eén kaart', grid: 'Een kaart per plek',
    connect: 'Plaatsen verbinden', none: 'Nee', line: 'Recht', arc: 'Gebogen',
    marker: 'Markering', pin: 'Speld', heart: 'Hart', dot: 'Stip', numbers: 'Plaatsen nummeren', labels: 'Namen op de kaart',
    tileShape: 'Kleine kaarten', circle: 'Cirkels', square: 'Vierkanten', tileKm: 'Gebied rond elke plek', km: (v: number) => `${(v * 2).toFixed(1).replace('.', ',')} km breed`,
    weight: 'Lijndikte',
  },
}

const uid = () => Math.random().toString(36).slice(2, 9)
const DEFAULT_HOMES: Home[] = [
  { id: 'a', place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, name: 'Ghent', label: '2012 – 2016' },
  { id: 'b', place: 'Amsterdam, Netherlands', lat: 52.3676, lon: 4.9041, name: 'Amsterdam', label: '2016 – 2021' },
  { id: 'c', place: 'Copenhagen, Denmark', lat: 55.6761, lon: 12.5683, name: 'Copenhagen', label: '2021 – 2024' },
  { id: 'd', place: 'Lisbon, Portugal', lat: 38.7223, lon: -9.1393, name: 'Lisbon', label: '2024 –' },
]

const detailFor = (halfKm: number): Detail => (halfKm <= 2.5 ? 'full' : halfKm <= 8 ? 'streets' : 'major')

export function Studio() {
  const t = useT(STR)
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    homes: DEFAULT_HOMES,
    titleText: null as string | null, subtitle: '', listText: null as string | null,
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<MapPalette>,
    view: 'map' as PlacesOptions['layout'], connect: 'arc' as PlacesOptions['connect'], marker: 'dot' as Marker, numbers: false, labels: true,
    tileShape: 'circle' as PlacesOptions['tileShape'], tileKm: 1.6, weight: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const [adding, setAdding] = useState(false)
  const homes = config.homes
  const setHome = (id: string, patch: Partial<Home>) => set('homes', homes.map((h) => (h.id === id ? { ...h, ...patch } : h)))
  const move = (i: number, d: number) => { const next = [...homes]; [next[i], next[i + d]] = [next[i + d], next[i]]; set('homes', next) }

  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const grid = config.view === 'grid'
  const view = useMemo(() => {
    if (!homes.length) return null
    const L = mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')
    return fitHomes(homes, L)
  }, [homes, paper.w, paper.h, config.shape, config.layout])
  const box = useMemo(() => (view && !grid ? bboxAround(view.lat, view.lon, view.halfW * 1.03, view.halfH * 1.03) : null), [view, grid])
  const one = useMapData(box, detailFor(view ? Math.max(view.halfW, view.halfH) : 1))
  const tileKm = Math.min(6, Math.max(0.4, config.tileKm))
  const boxes = useMemo(() => (grid ? homes.map((h) => bboxAround(h.lat, h.lon, tileKm * 1.05)) : null), [grid, homes, tileKm])
  const tiles = useMapDataList(boxes, detailFor(tileKm))
  const loader = grid ? tiles : one

  const autoList = homes.map((h) => h.name).join('  ·  ')
  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.paper
  const options = useMemo((): PlacesOptions => ({
    homes, layout: config.view, data: one.data, tiles: tiles.data ?? homes.map(() => null), tileKm, tileShape: config.tileShape,
    connect: config.connect, marker: config.marker, numbers: config.numbers, labels: config.labels,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font, weight: config.weight,
    title: config.titleText ?? t.defaultTitle, subtitle: config.subtitle, lines: [config.listText ?? autoList],
  }), [homes, config, one.data, tiles.data, tileKm, theme, t.defaultTitle, autoList])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderPlaces(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderPlaces(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'places', label: t.steps.places, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placesTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placesLead}</p>
          </div>
          <ol className="space-y-2.5">
            {homes.map((h, i) => (
              <li key={h.id} className="rounded-xl border border-line bg-white p-3">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm italic text-brass">{String(i + 1).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-muted">{h.place}</span>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} title={t.up} aria-label={t.up} className="p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                  <button type="button" disabled={i === homes.length - 1} onClick={() => move(i, 1)} title={t.down} aria-label={t.down} className="p-1 text-muted hover:text-ink disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                  <button type="button" disabled={homes.length < 2} onClick={() => set('homes', homes.filter((x) => x.id !== h.id))} title={t.remove} aria-label={t.remove} className="p-1 text-muted hover:text-rose-700 disabled:opacity-30"><X className="size-3.5" /></button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input value={h.name} onChange={(e) => setHome(h.id, { name: e.target.value })} placeholder={t.name} maxLength={40} className="field" aria-label={t.name} />
                  <input value={h.label} onChange={(e) => setHome(h.id, { label: e.target.value })} placeholder={t.yearsPh} maxLength={40} className="field" aria-label={t.years} />
                </div>
              </li>
            ))}
          </ol>
          {homes.length >= MAX ? <p className="text-xs text-muted">{t.full}</p> : adding ? (
            <PlaceSearch value={{ place: '', lat: 0, lon: 0, tz: 'UTC' }} zones={zones} onPick={(p) => {
              set('homes', [...homes, { id: uid(), place: p.place, lat: p.lat, lon: p.lon, name: splitPlace(p.place)[0], label: '' }])
              setAdding(false)
            }} />
          ) : <button type="button" onClick={() => setAdding(true)} className="btn-ghost w-full"><Plus className="size-4" />{t.add}</button>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={t.defaultTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.listLine}><AutoText value={config.listText} auto={autoList} onChange={(v) => set('listText', v)} maxLength={160} /></Field>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={loader.data ? drawThumb : null} shapes={!grid}
          colorKeys={['bg', 'water', 'road', 'accent', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <Field label={t.layout}><Segmented value={config.view} onChange={(v) => set('view', v)} options={[['map', t.one], ['grid', t.grid]]} /></Field>
          {grid ? <>
            <Field label={t.tileShape}><Segmented value={config.tileShape} onChange={(v) => set('tileShape', v)} options={[['circle', t.circle], ['square', t.square]]} /></Field>
            <Slider label={t.tileKm} value={tileKm} min={0.4} max={6} step={0.1} scale="log" onChange={(v) => set('tileKm', v)} format={(v) => t.km(v)} />
          </> : <>
            <Field label={t.connect}><Segmented value={config.connect} onChange={(v) => set('connect', v)} options={[['none', t.none], ['line', t.line], ['arc', t.arc]]} /></Field>
            <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
              <Switch checked={config.labels} onChange={(v) => set('labels', v)}>{t.labels}</Switch>
              <Switch checked={config.numbers} onChange={(v) => set('numbers', v)}>{t.numbers}</Switch>
            </div>
          </>}
          {(grid || !config.numbers) && <Field label={t.marker}><Segmented value={config.marker} onChange={(v) => set('marker', v)} options={[['dot', t.dot], ['pin', t.pin], ['heart', t.heart]]} /></Field>}
          <Slider label={t.weight} value={config.weight} min={0.4} max={2.2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={homes.length ? draw : null} ready={!!loader.data && !loader.loading} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['homes', 'titleText', 'subtitle', 'listText']}
      fileName={`places-${homes.map((h) => h.name).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'map'}`} pdfTitle={options.title || 'Places'}
      footer={autoList}
      status={loader.loading ? <><Loader2 className="size-3.5 animate-spin" />{t.fetching}</> : loader.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
