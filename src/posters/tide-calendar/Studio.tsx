import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { THEMES, type Palette } from '../star-map/render'
import { allTimeZones, dms, zonedToUtc } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { slug } from '../personal/art'
import { SkyStyleStep } from '../sky/ui'
import { skyPalette } from '../sky/layout'
import { daysInMonth, monthPhases } from '../moon-calendar/phases'
import { renderTides, type TideMonth, type TideOptions } from './render'
import { extremes, fitSite, tideModel, type TideSite, type TideType } from './tides'

const APP_ID = 'tide-calendar'

const STR = {
  en: {
    steps: { place: 'Coast', tide: 'Tide', text: 'Words', style: 'Style', calendar: 'Calendar' },
    loading: 'Waiting for the tide…',
    placeTitle: 'Your coast', placeLead: 'A harbour, a beach town, the pier where you grew up. Pick the year, or one month to see each day’s high tides.',
    year: 'Year', span: 'Show', spanYear: 'A year', spanMonth: 'A month', month: 'Month',
    tideTitle: 'Set the tide', tideLead: 'The Moon and Sun set the rhythm; the shape of the coast sets the timing. Paste high tides from a local tide table (harbour, coastguard or a tide website) and every other tide is worked out from them.',
    refs: 'High tides from a tide table', refsPh: '2026-01-03 05:42 18:01\n2026-01-04 06:30 18:52\n…',
    refsNote: 'One day per line: the date, then its high-tide times in local time. One tide sets the timing; two weeks of them also fit springs, neaps and the daily difference, for times within about 10 minutes.',
    parsed: (n: number, err: string) => `${n} high ${n === 1 ? 'tide' : 'tides'} read${err ? ` · fits within ${err} min on average` : ''}`, fitting: 'Fitting…',
    type: 'Tide type', semi: 'Twice a day', mixed: 'Mixed', diurnal: 'Once a day',
    typeNote: 'Most of Europe and the Atlantic has two similar tides a day. Much of the Pacific coast of North America is mixed; parts of the Gulf of Mexico and Southeast Asia have one.',
    age: 'Spring tides after full/new moon',
    needRef: 'Paste high tides from a local tide table to set the times',
    disclaimer: 'Predicted from astronomy and your reference tides: right for a calendar on the wall, not for navigation.',
    textTitle: 'The words', textLead: 'Title and lines follow the place until you change them. An emptied field is left off the design.',
    title: 'Title', subtitle: 'Dedication', subtitlePh: 'Where the sea meets home', showYear: 'Year', showCoords: 'Coordinates', showLegend: 'Explanation line',
    calTitle: 'The calendar', times: 'High tide times in each day', layout: 'Layout', poster: 'With text', artOnly: 'Calendar only', frame: 'Fine border around the design',
    tidesOf: (y: string) => `Tides ${y}`, legend: 'Moons mark spring tides · times are high water',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    days: (d: number) => `${d.toFixed(1)} days`,
  },
  nl: {
    steps: { place: 'Kust', tide: 'Getij', text: 'Woorden', style: 'Stijl', calendar: 'Kalender' },
    loading: 'Wachten op het tij…',
    placeTitle: 'Jouw kust', placeLead: 'Een haven, een badplaats, de pier waar je opgroeide. Kies het jaar, of één maand om elke dag de hoogwaters te zien.',
    year: 'Jaar', span: 'Toon', spanYear: 'Een jaar', spanMonth: 'Een maand', month: 'Maand',
    tideTitle: 'Het getij instellen', tideLead: 'Maan en zon bepalen het ritme; de vorm van de kust bepaalt de timing. Plak hoogwaters uit een lokale getijdentabel (haven, kustwacht of een getijdensite) en alle andere getijden worden ervan afgeleid.',
    refs: 'Hoogwaters uit een getijdentabel', refsPh: '2026-01-03 05:42 18:01\n2026-01-04 06:30 18:52\n…',
    refsNote: 'Eén dag per regel: de datum, dan de hoogwateruren in lokale tijd. Eén getij zet de timing; twee weken getijden passen ook springtij, doodtij en het dagelijkse verschil aan, tot op ongeveer 10 minuten.',
    parsed: (n: number, err: string) => `${n} ${n === 1 ? 'hoogwater' : 'hoogwaters'} gelezen${err ? ` · gemiddeld ${err} min afwijking` : ''}`, fitting: 'Aanpassen…',
    type: 'Soort getij', semi: 'Twee per dag', mixed: 'Gemengd', diurnal: 'Eén per dag',
    typeNote: 'Het grootste deel van Europa en de Atlantische kust heeft twee gelijke getijden per dag. Grote delen van de Noord-Amerikaanse Pacifische kust zijn gemengd; delen van de Golf van Mexico en Zuidoost-Azië hebben er één.',
    age: 'Springtij na volle/nieuwe maan',
    needRef: 'Plak hoogwaters uit een lokale getijdentabel om de uren in te stellen',
    disclaimer: 'Voorspeld uit de sterrenkunde en jouw referentiegetijden: juist voor een kalender aan de muur, niet voor navigatie.',
    textTitle: 'De woorden', textLead: 'Titel en regels volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', subtitle: 'Opdracht', subtitlePh: 'Waar de zee thuiskomt', showYear: 'Jaar', showCoords: 'Coördinaten', showLegend: 'Uitleg',
    calTitle: 'De kalender', times: 'Hoogwateruren in elke dag', layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen de kalender', frame: 'Fijne rand rond het ontwerp',
    tidesOf: (y: string) => `Getijden ${y}`, legend: 'Manen tonen springtij · uren zijn hoogwater',
    weekdays: ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'],
    days: (d: number) => `${d.toFixed(1)} dagen`,
  },
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * High-water times pasted from a tide table: a date per line (2026-01-03, 03/01/2026,
 * 3-1-2026 or 3.1.2026, day first) followed by one or more times (05:42, 5.42, 5h42).
 * Returns UTC instants, sorted.
 */
function parseTides(text: string, tz: string): number[] {
  const out: number[] = []
  for (const line of text.split('\n')) {
    let y: number, m: number, d: number, rest: string
    const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(line)
    const dmy = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(line)
    if (iso) { [y, m, d] = [+iso[1], +iso[2], +iso[3]]; rest = line.slice(iso.index + iso[0].length) }
    else if (dmy) { [d, m, y] = [+dmy[1], +dmy[2], +dmy[3]]; rest = line.slice(dmy.index + dmy[0].length) }
    else continue
    if (m < 1 || m > 12 || d < 1 || d > 31) continue
    for (const tm of rest.matchAll(/\b(\d{1,2})[:.h](\d{2})\b/g)) {
      const hh = +tm[1], mm = +tm[2]
      if (hh > 23 || mm > 59) continue
      const ms = zonedToUtc(`${y}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(mm)}`, tz)
      if (Number.isFinite(ms)) out.push(ms)
    }
  }
  return out.sort((a, b) => a - b)
}

export function Studio() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ostend, Belgium', lat: 51.2154, lon: 2.9286, tz: 'Europe/Brussels',
    year: new Date().getFullYear(), span: 'year' as 'year' | 'month', month: new Date().getMonth() + 1,
    refs: '', tideType: 'semidiurnal' as TideType, age: 1.5,
    titleText: null as string | null, subtitle: '', showYear: true, showCoords: true, showLegend: true,
    showTimes: true, layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<Palette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))
  const { year, tz } = config

  const refMs = useMemo(() => parseTides(config.refs, tz), [config.refs, tz])
  // fitting takes a moment with many tides: wait for a pause in the typing
  const [fit, setFit] = useState<{ key: string; site: TideSite; error: number } | null>(null)
  const fitKey = `${refMs.join()}|${config.tideType}`
  useEffect(() => {
    if (!refMs.length) return
    const id = setTimeout(() => setFit({ key: fitKey, ...fitSite(config.tideType, refMs) }), 350)
    return () => clearTimeout(id)
  }, [fitKey, refMs, config.tideType])
  const fitted = refMs.length > 0 && fit?.key === fitKey ? fit : null
  const single = refMs.length < 4
  const site = useMemo((): TideSite => fitted ? (single ? { ...fitted.site, age: config.age } : fitted.site) : { lag: 0, age: config.age, type: config.tideType },
    [fitted, single, config.age, config.tideType])
  const height = useMemo(() => tideModel(site), [site])

  const monthNums = useMemo(() => (config.span === 'year' ? Array.from({ length: 12 }, (_, i) => i + 1) : [config.month]), [config.span, config.month])
  const months = useMemo((): TideMonth[] => monthNums.map((m) => {
    const n = daysInMonth(year, m)
    const dayStarts = Array.from({ length: n + 1 }, (_, d) => d < n ? zonedToUtc(`${year}-${pad(m)}-${pad(d + 1)}T00:00`, tz)
      : zonedToUtc(`${m === 12 ? year + 1 : year}-${pad(m === 12 ? 1 : m + 1)}-01T00:00`, tz))
    const phases = monthPhases(year, m, tz).filter((d) => d.principal !== undefined).map((d) => ({ at: d.at!, q: d.principal! }))
    const label = new Intl.DateTimeFormat(locale, { month: config.span === 'year' ? 'short' : 'long', timeZone: 'UTC' }).format(Date.UTC(year, m - 1, 15)).replace('.', '')
    return { dayStarts, phases, label: config.span === 'year' ? label.toUpperCase() : label }
  }), [monthNums, year, tz, locale, config.span])
  const range = useMemo(() => [months[0].dayStarts[0], months[months.length - 1].dayStarts.at(-1)!] as const, [months])
  const ext = useMemo(() => extremes(height, range[0], range[1]), [height, range])
  const peak = useMemo(() => ext.reduce((m, e) => Math.max(m, Math.abs(e.h)), 0.01), [ext])
  const clock = useMemo(() => {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    return (ms: number) => f.format(ms)
  }, [tz])

  const city = config.place.split(',')[0]?.trim() ?? ''
  const palette = skyPalette(config)
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(year, config.month - 1, 15))
  const lines = [
    [config.showYear ? t.tidesOf(config.span === 'year' ? String(year) : `${monthName} ${year}`) : '', config.showCoords ? `${dms(config.lat, 'N', 'S')} ${dms(config.lon, 'E', 'W')}` : ''].filter(Boolean).join(' · '),
    config.showLegend ? t.legend : '',
  ]
  const linesKey = lines.join('|'), paletteKey = JSON.stringify(palette)
  const firstWeekday = useMemo(() => monthNums.map((m) => ((new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7) + 1), [monthNums, year])

  const options = useMemo((): TideOptions => ({
    span: config.span, months, height, peak, extremes: ext, clock, weekdays: t.weekdays, firstWeekday,
    showTimes: config.showTimes, south: config.lat < 0, layout: config.layout, frame: config.frame,
    palette: JSON.parse(paletteKey) as Palette, font: config.font,
    title: config.titleText ?? city, subtitle: config.subtitle, lines: linesKey.split('|'),
  }), [config.span, months, height, peak, ext, clock, t.weekdays, firstWeekday, config.showTimes, config.lat, config.layout, config.frame, paletteKey, config.font, config.titleText, city, config.subtitle, linesKey])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderTides(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = THEMES[id]
    renderTides(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const monthNames = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2000, i, 15)))

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p }))} />
          <Field label={t.span}><Segmented value={config.span} onChange={(v) => set('span', v)} options={[['year', t.spanYear], ['month', t.spanMonth]]} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.year}><input type="number" min={1900} max={2100} value={year} onChange={(e) => { const v = Number(e.target.value); if (v >= 1900 && v <= 2100) set('year', v) }} className="field" /></Field>
            {config.span === 'month' && (
              <Field label={t.month}><select value={config.month} onChange={(e) => set('month', Number(e.target.value))} className="field">{monthNames.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}</select></Field>
            )}
          </div>
        </Section>
      ),
    },
    {
      id: 'tide', label: t.steps.tide, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.tideTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.tideLead}</p>
          </div>
          <Field label={t.refs} hint={t.refsNote}>
            <textarea value={config.refs} onChange={(e) => set('refs', e.target.value)} placeholder={t.refsPh} rows={6} className="field font-mono text-xs" />
          </Field>
          {refMs.length ? <p className="-mt-2 text-xs text-muted">{fitted ? t.parsed(refMs.length, refMs.length > 1 ? fitted.error.toFixed(0) : '') : t.fitting}</p>
            : <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">{t.needRef}.</p>}
          <Field label={t.type} hint={t.typeNote}><Segmented value={config.tideType} onChange={(v) => set('tideType', v)} options={[['semidiurnal', t.semi], ['mixed', t.mixed], ['diurnal', t.diurnal]]} /></Field>
          {single && <Slider label={t.age} value={config.age} min={0} max={3} step={0.1} onChange={(v) => set('age', v)} format={t.days} />}
          <p className="text-xs text-muted">{t.disclaimer}</p>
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
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showYear} onChange={(v) => set('showYear', v)}>{t.showYear}</Switch>
            <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
            <Switch checked={config.showLegend} onChange={(v) => set('showLegend', v)}>{t.showLegend}</Switch>
          </div>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <SkyStyleStep config={config} setConfig={setConfig} palette={palette} drawThumb={drawThumb} colorKeys={['bg', 'sky', 'star', 'milky', 'label', 'text']} />,
    },
    {
      id: 'calendar', label: t.steps.calendar, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.calTitle}</h2>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            {config.span === 'month' && <Switch checked={config.showTimes} onChange={(v) => set('showTimes', v)}>{t.times}</Switch>}
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={palette.bg}
      status={refMs.length ? undefined : t.needRef}
      momentKeys={['place', 'lat', 'lon', 'tz', 'year', 'span', 'month', 'refs', 'tideType', 'age', 'titleText', 'subtitle', 'showYear', 'showCoords', 'showLegend']}
      fileName={`tides-${slug(city, 'coast')}-${year}`} pdfTitle={options.title || 'Tide calendar'}
      footer={lang === 'nl' ? `Getijden ${year}` : `Tides ${year}`} />
  )
}
