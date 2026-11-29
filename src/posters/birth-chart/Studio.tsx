import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { THEMES, type Palette } from '../star-map/render'
import { allTimeZones, zonedToUtc } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { slug } from '../personal/art'
import { SkyStyleStep } from '../sky/ui'
import { formatDate, skyPalette } from '../sky/layout'
import { BODY_NAME, SIGN_NAME, chartAt, degreeInSign, signOf } from './chart'
import { renderChart, type ChartOptions } from './render'

const APP_ID = 'birth-chart'

const STR = {
  en: {
    steps: { moment: 'Birth', text: 'Words', style: 'Style', chart: 'Chart' },
    loading: 'Aligning the planets…',
    momentTitle: 'The birthday', momentLead: 'Where and when you were born. The time and place set the rising sign and the houses; without a time, the chart starts at 0° Aries.',
    date: 'Date', time: 'Time', zone: 'Time zone', knowTime: 'I know the time of birth',
    textTitle: 'The words', textLead: 'The title follows the date until you change it. An emptied field is left off the design.',
    title: 'Title', titleAuto: 'The sky on your birthday', subtitle: 'Name or dedication', subtitlePh: 'Lily Rose',
    placeLabel: 'Place name', showBig3: 'Sun, Moon and rising', showDate: 'Date and time', showPlace: 'Place',
    chartTitle: 'The chart', labels: 'Labels', symbols: 'Symbols', names: 'Names',
    houses: 'Houses', aspects: 'Aspect lines', degrees: 'Degrees by each planet',
    layout: 'Layout', poster: 'With text', artOnly: 'Chart only', frame: 'Fine border around the design',
    sunIn: (s: string) => `Sun in ${s}`, moonIn: (s: string) => `Moon in ${s}`, rising: (s: string) => `${s} rising`,
    in: 'in',
  },
  nl: {
    steps: { moment: 'Geboorte', text: 'Woorden', style: 'Stijl', chart: 'Kaart' },
    loading: 'De planeten op een rij zetten…',
    momentTitle: 'De verjaardag', momentLead: 'Waar en wanneer je geboren bent. Tijd en plaats bepalen de ascendant en de huizen; zonder tijd begint de kaart op 0° Ram.',
    date: 'Datum', time: 'Tijd', zone: 'Tijdzone', knowTime: 'Ik ken het geboorte-uur',
    textTitle: 'De woorden', textLead: 'De titel volgt de datum tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', titleAuto: 'De hemel op je verjaardag', subtitle: 'Naam of opdracht', subtitlePh: 'Lily Rose',
    placeLabel: 'Plaatsnaam', showBig3: 'Zon, maan en ascendant', showDate: 'Datum en tijd', showPlace: 'Plaats',
    chartTitle: 'De kaart', labels: 'Labels', symbols: 'Symbolen', names: 'Namen',
    houses: 'Huizen', aspects: 'Aspectlijnen', degrees: 'Graden bij elke planeet',
    layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen de kaart', frame: 'Fijne rand rond het ontwerp',
    sunIn: (s: string) => `Zon in ${s}`, moonIn: (s: string) => `Maan in ${s}`, rising: (s: string) => `Ascendant ${s}`,
    in: 'in',
  },
}

export function Studio() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels',
    date: '2016-06-18', time: '07:42', knowTime: true,
    titleText: null as string | null, subtitle: '', placeText: null as string | null,
    showBig3: true, showDate: true, showPlace: true,
    labels: 'symbols' as 'symbols' | 'names', houses: true, aspects: true, degrees: false,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'gold', font: 'cormorant', colors: {} as Partial<Palette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const instant = useMemo(() => zonedToUtc(`${config.date}T${config.knowTime ? config.time : '12:00'}`, config.tz), [config.date, config.time, config.knowTime, config.tz])
  const chart = useMemo(() => chartAt(instant, config.knowTime ? { lat: config.lat, lon: config.lon } : null), [instant, config.knowTime, config.lat, config.lon])
  const signs = SIGN_NAME[lang]
  const sun = chart.bodies[0], moon = chart.bodies[1]
  const city = config.place.split(',')[0]?.trim() ?? ''
  const palette = skyPalette(config)

  const big3 = [t.sunIn(signs[signOf(sun.lon)]), t.moonIn(signs[signOf(moon.lon)]), chart.asc !== null ? t.rising(signs[signOf(chart.asc)]) : ''].filter(Boolean).join(' · ')
  const lines = [
    config.showBig3 ? big3 : '',
    [config.showDate ? `${formatDate(config.date, locale)}${config.knowTime ? ` · ${config.time}` : ''}` : '', config.showPlace ? config.placeText ?? city : ''].filter(Boolean).join(' · '),
  ]
  const linesKey = lines.join('|'), paletteKey = JSON.stringify(palette)
  const options = useMemo((): ChartOptions => ({
    chart, labels: config.labels, houses: config.houses, aspects: config.aspects, degrees: config.degrees,
    layout: config.layout, frame: config.frame, palette: JSON.parse(paletteKey) as Palette, font: config.font, lang,
    title: config.titleText ?? t.titleAuto, subtitle: config.subtitle, lines: linesKey.split('|'),
  }), [chart, config.labels, config.houses, config.aspects, config.degrees, config.layout, config.frame, paletteKey, config.font, lang, config.titleText, t.titleAuto, config.subtitle, linesKey])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderChart(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = THEMES[id]
    renderChart(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'moment', label: t.steps.moment, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.momentTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.momentLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p, placeText: null }))} />
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.date}><input type="date" value={config.date} onChange={(e) => e.target.value && set('date', e.target.value)} className="field" /></Field>
            <Field label={t.time}><input type="time" value={config.time} disabled={!config.knowTime} onChange={(e) => e.target.value && set('time', e.target.value)} className="field disabled:opacity-40" /></Field>
          </div>
          <Switch checked={config.knowTime} onChange={(v) => set('knowTime', v)}>{t.knowTime}</Switch>
          <Field label={t.zone}>
            <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field">{zones.map((z) => <option key={z} value={z}>{z}</option>)}</select>
          </Field>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl border border-line bg-white px-4 py-3 text-xs tabular-nums">
            {chart.bodies.map((b) => (
              <li key={b.name} className="flex justify-between gap-2"><span className="text-muted">{BODY_NAME[b.name][lang]}</span><span>{degreeInSign(b.lon)} {signs[signOf(b.lon)]}{b.retrograde ? ' ℞' : ''}</span></li>
            ))}
            {chart.asc !== null && <li className="flex justify-between gap-2"><span className="text-muted">ASC</span><span>{degreeInSign(chart.asc)} {signs[signOf(chart.asc)]}</span></li>}
          </ul>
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
          <Field label={t.title}><AutoText value={config.titleText} auto={t.titleAuto} onChange={(v) => set('titleText', v)} maxLength={60} className="field font-display text-lg" /></Field>
          <Field label={t.subtitle}><input value={config.subtitle} onChange={(e) => set('subtitle', e.target.value)} placeholder={t.subtitlePh} maxLength={90} className="field" /></Field>
          <Field label={t.placeLabel}><AutoText value={config.placeText} auto={city} onChange={(v) => set('placeText', v)} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showBig3} onChange={(v) => set('showBig3', v)}>{t.showBig3}</Switch>
            <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
            <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
          </div>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <SkyStyleStep config={config} setConfig={setConfig} palette={palette} drawThumb={drawThumb} colorKeys={['bg', 'sky', 'line', 'label', 'star', 'ring', 'milky', 'text']} />,
    },
    {
      id: 'chart', label: t.steps.chart, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.chartTitle}</h2>
          <Field label={t.labels}><Segmented value={config.labels} onChange={(v) => set('labels', v)} options={[['symbols', t.symbols], ['names', t.names]]} /></Field>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {config.knowTime && <Switch checked={config.houses} onChange={(v) => set('houses', v)}>{t.houses}</Switch>}
            <Switch checked={config.aspects} onChange={(v) => set('aspects', v)}>{t.aspects}</Switch>
            <Switch checked={config.degrees} onChange={(v) => set('degrees', v)}>{t.degrees}</Switch>
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'date', 'time', 'knowTime', 'titleText', 'subtitle', 'placeText', 'showBig3', 'showDate', 'showPlace']}
      fileName={`birth-chart-${slug(config.subtitle || config.date, 'chart')}`} pdfTitle={options.title || 'Birth chart'}
      footer={big3} />
  )
}
