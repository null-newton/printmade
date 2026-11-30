import { useCallback, useMemo, useRef, useState } from 'react'
import { AlertTriangle, FileUp, Loader2 } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider } from '../../components/controls'
import { PAPERS } from '../print'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { bboxAround, niceInterval, parseGpx, smooth, type Detail, type Track } from '../map/geo'
import { useElevation, useMapData } from '../map/hooks'
import { MAP_THEMES, mapLayout, type MapPalette, type Shape } from '../map/render'
import { MapStyleStep, MapTextStep, PresetChips } from '../map/ui'
import { MARATHON_M, RACES, courseTrack, fitTrack, renderRace, type RaceOptions } from './render'

const APP_ID = 'race'

const STR = {
  en: {
    steps: { race: 'Race', text: 'Words', style: 'Style', map: 'Map' },
    loading: 'Lining up at the start…', fetchingStreets: 'Loading the streets…', fetchingElevation: 'Loading elevation…', failed: 'The map data could not be loaded. Try again in a moment.',
    raceTitle: 'Your race', raceLead: 'One of the big city marathons, or any race from your own GPX file. Add your finish time and bib number to make it yours.',
    courses: 'Marathons', approx: 'Course lines follow the published course maps through the streets; courses change from year to year, so check yours against the organiser\'s map.',
    upload: 'Use my own GPX', ownTrack: (n: string) => `Your track: ${n}`, badFile: 'That file has no track or route points.',
    distance: 'Race distance', marathon: 'Marathon · 42.195 km', half: 'Half marathon · 21.1 km', k10: '10 km', k5: '5 km', recorded: (km: string) => `As recorded · ${km} km`,
    textLead: 'Your name goes in the dedication; the time and bib are printed under the date. An emptied field is left off the design.',
    subtitlePh: 'Your name', date: 'Date', datePh: 'e.g. 27 September 2026', time: 'Finish time', timePh: '3:42:17', bib: 'Bib number', bibPh: '12345', bibWord: 'Bib',
    mapTitle: 'The map', background: 'Background', contours: 'Contours', streets: 'Streets', plain: 'Plain', tooBig: 'This course is too large for a street map; showing contours.',
    markers: 'Distance markers', every5: 'Every 5 km', everyKm: 'Every km', everyMi: 'Every mile', none: 'None',
    routeWidth: 'Route width', weight: 'Background lines',
  },
  nl: {
    steps: { race: 'Wedstrijd', text: 'Woorden', style: 'Stijl', map: 'Kaart' },
    loading: 'Opstellen aan de start…', fetchingStreets: 'Straten laden…', fetchingElevation: 'Hoogtes laden…', failed: 'De kaartgegevens konden niet geladen worden. Probeer het zo meteen opnieuw.',
    raceTitle: 'Jouw wedstrijd', raceLead: 'Een van de grote stadsmarathons, of eender welke wedstrijd uit je eigen GPX-bestand. Voeg je eindtijd en borstnummer toe om hem van jou te maken.',
    courses: 'Marathons', approx: 'De parcourslijnen volgen de gepubliceerde parcourskaarten door de straten; parcours veranderen van jaar tot jaar, dus vergelijk het jouwe met de kaart van de organisator.',
    upload: 'Mijn eigen GPX gebruiken', ownTrack: (n: string) => `Jouw track: ${n}`, badFile: 'Dat bestand bevat geen route- of trackpunten.',
    distance: 'Wedstrijdafstand', marathon: 'Marathon · 42,195 km', half: 'Halve marathon · 21,1 km', k10: '10 km', k5: '5 km', recorded: (km: string) => `Zoals opgenomen · ${km} km`,
    textLead: 'Je naam komt in de opdracht; tijd en borstnummer staan onder de datum. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Je naam', date: 'Datum', datePh: 'bv. 27 september 2026', time: 'Eindtijd', timePh: '3:42:17', bib: 'Borstnummer', bibPh: '12345', bibWord: 'Nr.',
    mapTitle: 'De kaart', background: 'Achtergrond', contours: 'Hoogtelijnen', streets: 'Straten', plain: 'Leeg', tooBig: 'Dit parcours is te groot voor een stratenkaart; hoogtelijnen worden getoond.',
    markers: 'Afstandsmarkeringen', every5: 'Om de 5 km', everyKm: 'Elke km', everyMi: 'Elke mijl', none: 'Geen',
    routeWidth: 'Dikte van de route', weight: 'Achtergrondlijnen',
  },
}

const detailFor = (halfKm: number): Detail | null => (halfKm <= 2.5 ? 'full' : halfKm <= 8 ? 'streets' : halfKm <= 30 ? 'major' : null)

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    course: 'berlin', track: null as Track | null, official: MARATHON_M,
    titleText: null as string | null, subtitle: '', date: '', time: '', bib: '',
    layout: 'poster' as 'poster' | 'map', frame: false, shape: 'rect' as Shape, border: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<MapPalette>,
    background: 'streets' as RaceOptions['background'], markers: 'km5' as RaceOptions['markers'], routeWidth: 1.3, weight: 1,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const [badFile, setBadFile] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const race = RACES.find((r) => r.id === config.course) ?? null
  const track = config.course === 'gpx' && config.track ? config.track : courseTrack(race ?? RACES[0])
  const official = config.official || track.distance
  const paper = PAPERS[config.paper] ?? PAPERS.a3
  const view = useMemo(() => fitTrack(track, mapLayout(1000, (1000 * paper.h) / paper.w, config.shape, config.layout === 'poster')), [track, paper.w, paper.h, config.shape, config.layout])
  const box = useMemo(() => bboxAround(view.lat, view.lon, view.halfW * 1.03, view.halfH * 1.03), [view])
  const detail = detailFor(Math.max(view.halfW, view.halfH))
  const background = config.background === 'streets' && !detail ? 'contours' : config.background
  const streets = useMapData(background === 'streets' ? box : null, detail ?? 'major')
  const elev = useElevation(background === 'contours' ? box : null, 420)
  const grid = useMemo(() => (elev.data ? smooth(elev.data, 3) : null), [elev.data])
  const interval = elev.data ? Math.max(5, niceInterval(elev.data.max - Math.max(0, elev.data.min), 24)) : 10

  const locale = lang === 'nl' ? 'nl-BE' : 'en-GB'
  const distLabel = `${(official / 1000).toLocaleString(locale, { maximumFractionDigits: 3 })} km`
  const autoTitle = race && config.course !== 'gpx' ? race.name : track.name
  const theme = MAP_THEMES[config.theme] ?? MAP_THEMES.minimal
  const options = useMemo((): RaceOptions => ({
    track, official, streets: streets.data, elev: elev.data, grid, background, markers: config.markers,
    shape: config.shape, poster: config.layout === 'poster', frame: config.frame, border: config.border,
    palette: { ...theme.palette, ...config.colors }, font: config.font, routeWidth: config.routeWidth, weight: config.weight, interval,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.date, [config.time, config.bib ? `${t.bibWord} ${config.bib}` : '', distLabel].filter(Boolean).join('  ·  ')],
  }), [track, official, streets.data, elev.data, grid, background, config, theme, interval, autoTitle, distLabel, t.bibWord])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderRace(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = MAP_THEMES[id]
    renderRace(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const tr = parseGpx(await file.text(), file.name.replace(/\.gpx$/i, '').replace(/[_-]+/g, ' '))
      setBadFile(false)
      setConfig((c) => ({ ...c, course: 'gpx', track: tr, official: 0, titleText: null }))
    } catch { setBadFile(true) }
  }
  const loadingBg = background === 'streets' ? streets : background === 'contours' ? elev : null
  const distances: [number, string][] = [[MARATHON_M, t.marathon], [21097.5, t.half], [10000, t.k10], [5000, t.k5], [0, t.recorded((track.distance / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }))]]

  const steps = [
    {
      id: 'race', label: t.steps.race, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.raceTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.raceLead}</p>
          </div>
          <PresetChips items={RACES.map((r) => ({ id: r.id, name: r.city }))} value={config.course} group={() => t.courses}
            onPick={(r) => setConfig((c) => ({ ...c, course: r.id, official: MARATHON_M, titleText: null }))} />
          <p className="text-xs text-muted">{t.approx}</p>
          <input ref={fileRef} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
          <button type="button" onClick={() => fileRef.current?.click()} className={config.course === 'gpx' ? 'btn-ink w-full' : 'btn-ghost w-full'}><FileUp className="size-4" />{t.upload}</button>
          {badFile && <p className="text-sm text-rose-700">{t.badFile}</p>}
          {config.track && config.course !== 'gpx' && <button type="button" onClick={() => setConfig((c) => ({ ...c, course: 'gpx', official: 0, titleText: null }))} className="text-left text-xs font-medium text-brass hover:text-ink">{t.ownTrack(config.track.name)}</button>}
          <Field label={t.distance}>
            <select value={config.official} onChange={(e) => set('official', Number(e.target.value))} className="field">
              {distances.map(([m, label]) => <option key={m} value={m}>{label}</option>)}
            </select>
          </Field>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <MapTextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.date}><input value={config.date} onChange={(e) => set('date', e.target.value)} placeholder={t.datePh} maxLength={60} className="field" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.time}><input value={config.time} onChange={(e) => set('time', e.target.value)} placeholder={t.timePh} maxLength={12} className="field tabular-nums" /></Field>
            <Field label={t.bib}><input value={config.bib} onChange={(e) => set('bib', e.target.value)} placeholder={t.bibPh} maxLength={10} className="field tabular-nums" /></Field>
          </div>
        </MapTextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style, content: (
        <MapStyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb}
          colorKeys={['bg', 'accent', 'minor', 'water', 'text']} />
      ),
    },
    {
      id: 'map', label: t.steps.map, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.mapTitle}</h2>
          <Field label={t.background} hint={config.background === 'streets' && !detail ? t.tooBig : undefined}>
            <Segmented value={config.background} onChange={(v) => set('background', v)} options={[['streets', t.streets], ['contours', t.contours], ['plain', t.plain]]} />
          </Field>
          <Field label={t.markers}>
            <select value={config.markers} onChange={(e) => set('markers', e.target.value as RaceOptions['markers'])} className="field">
              {([['km5', t.every5], ['km', t.everyKm], ['mi', t.everyMi], ['none', t.none]] as const).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Slider label={t.routeWidth} value={config.routeWidth} min={0.4} max={2.5} step={0.05} onChange={(v) => set('routeWidth', v)} format={(v) => `${Math.round(v * 100)}%`} />
          {background !== 'plain' && <Slider label={t.weight} value={config.weight} min={0.3} max={2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />}
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} ready={!loadingBg || (!!loadingBg.data && !loadingBg.loading)} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['course', 'track', 'official', 'titleText', 'subtitle', 'date', 'time', 'bib']}
      fileName={`race-${(options.title || 'race').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} pdfTitle={options.title || 'Race'}
      footer={distLabel}
      status={loadingBg?.loading ? <><Loader2 className="size-3.5 animate-spin" />{background === 'streets' ? t.fetchingStreets : t.fetchingElevation}</> : loadingBg?.error ? <><AlertTriangle className="size-3.5 text-rose-700" />{t.failed}</> : null} />
  )
}
