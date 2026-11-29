import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { THEMES, type MapOptions, type Palette, type SkyData } from '../star-map/render'
import { allTimeZones, dms, zonedToUtc } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { slug } from '../personal/art'
import { SkyStyleStep } from '../sky/ui'
import { formatDate, skyPalette } from '../sky/layout'
import { moonAt, moonPhaseName } from '../moon-date/moon'
import { renderBirth, type Art, type BirthOptions } from './render'

const APP_ID = 'birth-poster'

const STR = {
  en: {
    steps: { baby: 'Baby', text: 'Words', style: 'Style', sky: 'Sky' },
    loading: 'Counting little toes…',
    babyTitle: 'The little one', babyLead: 'The name, the numbers on the birth card and the moment: the sky is drawn for that night above the place they were born.',
    name: 'Name', namePh: 'Lena Rose', date: 'Date of birth', time: 'Time of birth', zone: 'Time zone',
    units: 'Units', metric: 'kg · cm', imperial: 'lb · in',
    weight: 'Weight', length: 'Length', lb: 'lb', oz: 'oz',
    textTitle: 'The words', textLead: 'The lines follow the details until you change them. An emptied field is left off the design.',
    subtitle: 'Line under the name', subtitleAuto: 'Welcome to the world', placeLabel: 'Place name',
    showWeight: 'Weight', showLength: 'Length', showTime: 'Time', showDate: 'Date', showPlace: 'Place', showCoords: 'Coordinates', showPhase: 'Moon phase',
    skyTitle: 'The sky', art: 'Artwork', stars: 'Star map', moon: 'Moon',
    constellations: 'Constellation lines', milky: 'Milky Way', planets: 'Planets & moon', realMoon: 'Realistic moon surface',
    ring: 'Ring', none: 'None', thin: 'Thin', double: 'Double',
    layout: 'Layout', poster: 'With text', artOnly: 'Artwork only', frame: 'Fine border around the design',
    labels: { weight: 'Weight', length: 'Length', time: 'Time' },
    footer: (phase: string) => phase,
  },
  nl: {
    steps: { baby: 'Baby', text: 'Woorden', style: 'Stijl', sky: 'Hemel' },
    loading: 'Kleine teentjes tellen…',
    babyTitle: 'De kleine', babyLead: 'De naam, de cijfers van het geboortekaartje en het moment: de hemel wordt getekend voor die nacht boven de plek waar de baby geboren werd.',
    name: 'Naam', namePh: 'Lena Rose', date: 'Geboortedatum', time: 'Geboorte-uur', zone: 'Tijdzone',
    units: 'Eenheden', metric: 'kg · cm', imperial: 'lb · in',
    weight: 'Gewicht', length: 'Lengte', lb: 'lb', oz: 'oz',
    textTitle: 'De woorden', textLead: 'De regels volgen de gegevens tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitle: 'Regel onder de naam', subtitleAuto: 'Welkom op de wereld', placeLabel: 'Plaatsnaam',
    showWeight: 'Gewicht', showLength: 'Lengte', showTime: 'Uur', showDate: 'Datum', showPlace: 'Plaats', showCoords: 'Coördinaten', showPhase: 'Maanfase',
    skyTitle: 'De hemel', art: 'Afbeelding', stars: 'Sterrenkaart', moon: 'Maan',
    constellations: 'Sterrenbeeldlijnen', milky: 'Melkweg', planets: 'Planeten & maan', realMoon: 'Realistisch maanoppervlak',
    ring: 'Ring', none: 'Geen', thin: 'Dun', double: 'Dubbel',
    layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen de afbeelding', frame: 'Fijne rand rond het ontwerp',
    labels: { weight: 'Gewicht', length: 'Lengte', time: 'Uur' },
    footer: (phase: string) => phase,
  },
}

const G_PER_LB = 453.59237, CM_PER_IN = 2.54

export function Studio() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    name: 'Lena Rose', place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels',
    date: '2026-03-14', time: '04:12',
    units: 'metric' as 'metric' | 'imperial', grams: 3450, cm: 51,
    subtitle: null as string | null, placeText: null as string | null,
    showWeight: true, showLength: true, showTime: true, showDate: true, showPlace: true, showCoords: false, showPhase: false,
    art: 'stars' as Art, constellations: true, milkyWay: true, planets: true, realMoon: true,
    ring: 'double' as 'none' | 'thin' | 'double',
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'blush', font: 'josefin', colors: {} as Partial<Palette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const [data, setData] = useState<SkyData | null>(null)
  useEffect(() => { void import('../star-map/sky-data.json').then((m) => setData(m.default as unknown as SkyData)) }, [])

  const instant = useMemo(() => zonedToUtc(`${config.date}T${config.time}`, config.tz), [config.date, config.time, config.tz])
  const moon = useMemo(() => moonAt(instant, config.lat, config.lon), [instant, config.lat, config.lon])
  const phase = moonPhaseName(moon, lang)
  const palette = skyPalette(config)
  const theme = THEMES[config.theme] ?? THEMES.midnight
  const city = config.place.split(',')[0]?.trim() ?? ''

  const imperial = config.units === 'imperial'
  const lbTotal = config.grams / G_PER_LB
  const lbs = Math.floor(lbTotal), oz = Math.round((lbTotal - lbs) * 16)
  const num = (v: number, d: number) => new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)
  const weightText = imperial ? `${oz === 16 ? lbs + 1 : lbs} lb ${oz === 16 ? 0 : oz} oz` : `${num(config.grams / 1000, lang === 'nl' ? 3 : 2)} kg`
  const lengthText = imperial ? `${num(config.cm / CM_PER_IN, 1)} in` : `${num(config.cm, config.cm % 1 ? 1 : 0)} cm`
  const timeText = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', hour12: lang === 'en' ? undefined : false }).format(new Date(`2000-01-01T${config.time}:00Z`))

  const stats = [
    { label: t.labels.weight, value: config.showWeight && config.grams > 0 ? weightText : '' },
    { label: t.labels.length, value: config.showLength && config.cm > 0 ? lengthText : '' },
    { label: t.labels.time, value: config.showTime ? timeText : '' },
  ]
  const lines = [
    [config.showDate ? formatDate(config.date, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '', config.showPlace ? config.placeText ?? city : ''].filter(Boolean).join(' · '),
    [config.showCoords ? `${dms(config.lat, 'N', lang === 'nl' ? 'Z' : 'S')} ${dms(config.lon, lang === 'nl' ? 'O' : 'E', 'W')}` : '', config.showPhase ? phase : ''].filter(Boolean).join(' · '),
  ]

  const key = JSON.stringify([palette, stats, lines])
  const options = useMemo((): BirthOptions => {
    const [pal, st, ln] = JSON.parse(key) as [Palette, BirthOptions['stats'], string[]]
    const sky: MapOptions = {
      lat: config.lat, lon: config.lon, time: instant, projection: 'equidistant', palette: pal, font: config.font, glow: theme.glow,
      constellations: config.constellations, constellationNames: false, starNames: false, planets: config.planets, moon: config.planets,
      milkyWay: config.milkyWay, grid: false, compass: false, starColors: false, magLimit: 6, starScale: 1, lineWidth: 1,
      ring: config.ring, layout: 'map', frame: false, title: '', subtitle: '', lines: [], lang,
    }
    return {
      art: config.art, data, sky, moon, realMoon: config.realMoon, layout: config.layout, frame: config.frame,
      palette: pal, font: config.font, glow: theme.glow, name: config.name, subtitle: config.subtitle ?? t.subtitleAuto, stats: st, lines: ln,
    }
  }, [key, config.lat, config.lon, instant, config.font, theme.glow, config.constellations, config.planets, config.milkyWay, config.ring, lang,
    config.art, data, moon, config.realMoon, config.layout, config.frame, config.name, config.subtitle, t.subtitleAuto])

  const waiting = config.art === 'stars' && !data
  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderBirth(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = THEMES[id]
    renderBirth(c, w, h, { ...options, palette: th.palette, sky: { ...options.sky, palette: th.palette, milkyWay: false }, font: th.font, glow: th.glow, realMoon: false })
  }, [options])

  const setWeight = (kg: number) => Number.isFinite(kg) && set('grams', Math.max(0, Math.round(kg * 1000)))
  const steps = [
    {
      id: 'baby', label: t.steps.baby, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.babyTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.babyLead}</p>
          </div>
          <Field label={t.name}><input value={config.name} onChange={(e) => set('name', e.target.value)} placeholder={t.namePh} maxLength={40} className="field font-display text-lg" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.date}><input type="date" value={config.date} onChange={(e) => e.target.value && set('date', e.target.value)} className="field" /></Field>
            <Field label={t.time}><input type="time" value={config.time} onChange={(e) => e.target.value && set('time', e.target.value)} className="field" /></Field>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, placeText: null }))} />
          <Field label={t.zone}>
            <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field">{zones.map((z) => <option key={z} value={z}>{z}</option>)}</select>
          </Field>
          <Field label={t.units}><Segmented value={config.units} onChange={(v) => set('units', v)} options={[['metric', t.metric], ['imperial', t.imperial]]} /></Field>
          {imperial ? (
            <div className="grid grid-cols-3 gap-3">
              <Field label={`${t.weight} (${t.lb})`}><input type="number" min={0} max={20} value={lbs} onChange={(e) => set('grams', Math.round((Number(e.target.value) + oz / 16) * G_PER_LB))} className="field" /></Field>
              <Field label={t.oz}><input type="number" min={0} max={15} value={oz % 16} onChange={(e) => set('grams', Math.round((lbs + Math.min(15.99, Number(e.target.value)) / 16) * G_PER_LB))} className="field" /></Field>
              <Field label={`${t.length} (in)`}><input type="number" min={0} max={30} step={0.1} value={Math.round((config.cm / CM_PER_IN) * 10) / 10} onChange={(e) => set('cm', Math.round(Number(e.target.value) * CM_PER_IN * 10) / 10)} className="field" /></Field>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Field label={`${t.weight} (kg)`}><input type="number" min={0} max={9} step={0.005} value={config.grams / 1000} onChange={(e) => setWeight(Number(e.target.value))} className="field" /></Field>
              <Field label={`${t.length} (cm)`}><input type="number" min={0} max={70} step={0.5} value={config.cm} onChange={(e) => set('cm', Math.max(0, Number(e.target.value)))} className="field" /></Field>
            </div>
          )}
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
          <Field label={t.subtitle}><AutoText value={config.subtitle} auto={t.subtitleAuto} onChange={(v) => set('subtitle', v)} maxLength={70} /></Field>
          <Field label={t.placeLabel}><AutoText value={config.placeText} auto={city} onChange={(v) => set('placeText', v)} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showWeight} onChange={(v) => set('showWeight', v)}>{t.showWeight}</Switch>
            <Switch checked={config.showLength} onChange={(v) => set('showLength', v)}>{t.showLength}</Switch>
            <Switch checked={config.showTime} onChange={(v) => set('showTime', v)}>{t.showTime}</Switch>
            <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
            <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
            <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
            <Switch checked={config.showPhase} onChange={(v) => set('showPhase', v)}>{t.showPhase}</Switch>
          </div>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <SkyStyleStep config={config} setConfig={setConfig} palette={palette} drawThumb={waiting ? null : drawThumb} colorKeys={['bg', 'sky', 'star', 'line', 'ring', 'text']} />,
    },
    {
      id: 'sky', label: t.steps.sky, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.skyTitle}</h2>
          <Field label={t.art}><Segmented value={config.art} onChange={(v) => set('art', v)} options={[['stars', t.stars], ['moon', t.moon]]} /></Field>
          <Field label={t.ring}><Segmented value={config.ring} onChange={(v) => set('ring', v)} options={[['none', t.none], ['thin', t.thin], ['double', t.double]]} /></Field>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {config.art === 'stars' ? <>
              <Switch checked={config.constellations} onChange={(v) => set('constellations', v)}>{t.constellations}</Switch>
              <Switch checked={config.milkyWay} onChange={(v) => set('milkyWay', v)}>{t.milky}</Switch>
              <Switch checked={config.planets} onChange={(v) => set('planets', v)}>{t.planets}</Switch>
            </> : <Switch checked={config.realMoon} onChange={(v) => set('realMoon', v)}>{t.realMoon}</Switch>}
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={waiting ? null : draw} ready={!waiting} loadingText={t.loading} background={palette.bg}
      momentKeys={['name', 'place', 'lat', 'lon', 'tz', 'date', 'time', 'grams', 'cm', 'subtitle', 'placeText']}
      fileName={`birth-${slug(config.name, 'baby')}`} pdfTitle={config.name || 'Birth poster'}
      footer={t.footer(phase)} />
  )
}
