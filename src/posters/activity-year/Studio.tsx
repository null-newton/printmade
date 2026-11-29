import { useCallback, useMemo, useRef, useState } from 'react'
import { FileUp, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { demoYear, readActivity, yearOf, type Activity, type Sport } from './activities'
import { renderYear, type Layout, type YearOptions } from './render'

const APP_ID = 'activity-year'
const DEMO_YEAR = 2025
const MAX = 800

const STR = {
  en: {
    steps: { data: 'Activities', text: 'Words', style: 'Style', layout: 'Layout' },
    loading: 'Lacing up…',
    dataTitle: 'Your year', dataLead: 'Add the GPX files of your runs, rides or walks, as many as you like at once. From Strava: Settings → My account → Download your data; the activities folder holds them (.fit.gz files aren\'t read: Strava exports those for some devices). Only a simplified route and the figures are kept.',
    upload: 'Add GPX files', drop: 'or drop them here · select many at once', reading: (n: number, of: number) => `Reading ${n} of ${of}…`,
    added: (n: number) => `${n} activities`, skipped: (n: number) => `${n} files could not be read`, clear: 'Remove all', demo: 'Showing a made-up year of runs until you add yours.',
    year: 'Year', sport: 'Sport', all: 'All', run: 'Runs', ride: 'Rides', walk: 'Walks', other: 'Other', units: 'Units',
    textLead: 'The title follows the year and sport until you change it. An emptied field is left off the design.',
    subtitlePh: 'Every kilometre of it', line: 'Detail line', linePh: 'e.g. Training for the Ghent marathon',
    statsTitle: 'Figures', count: 'Activities', distance: 'Distance', time: 'Time', climb: 'Climb',
    layoutTitle: 'The layout', layout: 'Show as', grid: 'Every route', overlay: 'One map', calendar: 'Calendar',
    sameScale: 'Routes at true size', weight: 'Line weight', months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
    title: (y: number, s: string) => `${s} ${y}`, sports: { all: 'Sport', run: 'Running', ride: 'Cycling', walk: 'Walking', other: 'Outdoors' },
    labels: { count: { run: 'Runs', ride: 'Rides', walk: 'Walks', other: 'Activities', all: 'Activities' }, distance: 'Distance', time: 'Hours', climb: 'Climbed' },
    footer: (n: number) => `${n} activities`,
  },
  nl: {
    steps: { data: 'Activiteiten', text: 'Woorden', style: 'Stijl', layout: 'Opmaak' },
    loading: 'Veters strikken…',
    dataTitle: 'Jouw jaar', dataLead: 'Voeg de GPX-bestanden van je loopjes, ritten of wandelingen toe, zoveel je wilt tegelijk. Van Strava: Instellingen → Mijn account → Je gegevens downloaden; de map activities bevat ze (.fit.gz-bestanden worden niet gelezen: Strava exporteert die voor sommige toestellen). Alleen een vereenvoudigde route en de cijfers worden bewaard.',
    upload: 'GPX-bestanden toevoegen', drop: 'of sleep ze hierheen · kies er veel tegelijk', reading: (n: number, of: number) => `${n} van ${of} lezen…`,
    added: (n: number) => `${n} activiteiten`, skipped: (n: number) => `${n} bestanden konden niet gelezen worden`, clear: 'Alles verwijderen', demo: 'Je ziet een verzonnen jaar hardlopen tot je het jouwe toevoegt.',
    year: 'Jaar', sport: 'Sport', all: 'Alles', run: 'Lopen', ride: 'Fietsen', walk: 'Wandelen', other: 'Andere', units: 'Eenheden',
    textLead: 'De titel volgt het jaar en de sport tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Elke kilometer ervan', line: 'Detailregel', linePh: 'bv. Training voor de marathon van Gent',
    statsTitle: 'Cijfers', count: 'Activiteiten', distance: 'Afstand', time: 'Tijd', climb: 'Hoogtemeters',
    layoutTitle: 'De opmaak', layout: 'Tonen als', grid: 'Elke route', overlay: 'Eén kaart', calendar: 'Kalender',
    sameScale: 'Routes op ware grootte', weight: 'Lijndikte', months: 'jan feb mrt apr mei jun jul aug sep okt nov dec',
    title: (y: number, s: string) => `${s} ${y}`, sports: { all: 'Sportjaar', run: 'Hardlopen', ride: 'Fietsen', walk: 'Wandelen', other: 'Buiten' },
    labels: { count: { run: 'Loopjes', ride: 'Ritten', walk: 'Wandelingen', other: 'Activiteiten', all: 'Activiteiten' }, distance: 'Afstand', time: 'Uren', climb: 'Geklommen' },
    footer: (n: number) => `${n} activiteiten`,
  },
}

export function Studio() {
  const t = useT(STR)
  const { locale } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    activities: null as Activity[] | null, year: null as number | null, sport: 'all' as Sport | 'all', units: 'km' as 'km' | 'mi',
    titleText: null as string | null, subtitle: '', lineText: '',
    showCount: true, showDistance: true, showTime: true, showClimb: false,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<ArtPalette>,
    view: 'grid' as Layout, sameScale: false, weight: 0.3,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const demo = useMemo(() => demoYear(DEMO_YEAR), [])
  const all = config.activities ?? demo
  const years = useMemo(() => {
    const count = new Map<number, number>()
    for (const a of all) { const y = yearOf(a); if (y !== null) count.set(y, (count.get(y) ?? 0) + 1) }
    return [...count.entries()].sort((a, b) => b[0] - a[0])
  }, [all])
  const busiest = years.length ? [...years].sort((a, b) => b[1] - a[1])[0][0] : DEMO_YEAR
  const year = config.year !== null && years.some(([y]) => y === config.year) ? config.year : busiest
  const sports = useMemo(() => [...new Set(all.map((a) => a.sport))], [all])
  const sport = config.sport === 'all' || sports.includes(config.sport) ? config.sport : 'all'
  const acts = useMemo(() => all.filter((a) => (yearOf(a) ?? year) === year && (sport === 'all' || a.sport === sport)), [all, year, sport])

  const km = acts.reduce((s, a) => s + a.distance, 0) / 1000
  const hours = acts.reduce((s, a) => s + (a.duration ?? 0), 0) / 3600
  const climb = acts.reduce((s, a) => s + a.gain, 0)
  const num = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v)
  const dist = config.units === 'mi' ? `${num(km / 1.609344)} mi` : `${num(km)} km`
  const stats = [
    { label: t.labels.count[sport], value: config.showCount ? num(acts.length) : '' },
    { label: t.labels.distance, value: config.showDistance ? dist : '' },
    { label: t.labels.time, value: config.showTime && hours > 0 ? num(hours) : '' },
    { label: t.labels.climb, value: config.showClimb && climb > 0 ? `${num(config.units === 'mi' ? climb * 3.28084 : climb)} ${config.units === 'mi' ? 'ft' : 'm'}` : '' },
  ]
  const autoTitle = t.title(year, t.sports[sport])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const statsKey = JSON.stringify(stats)

  const options = useMemo((): YearOptions => ({
    activities: acts, year, layout: config.view, sameScale: config.sameScale, weight: config.weight,
    stats: JSON.parse(statsKey) as YearOptions['stats'], monthNames: t.months.split(' '),
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle, lines: [config.lineText],
  }), [acts, year, config, statsKey, t.months, theme, autoTitle])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderYear(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderYear(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [skipped, setSkipped] = useState(0)
  const load = async (files: FileList | null | undefined) => {
    const list = [...(files ?? [])].filter((f) => /\.gpx$/i.test(f.name))
    if (!list.length) return
    const read: Activity[] = []
    let bad = 0
    for (let i = 0; i < list.length; i++) {
      setProgress([i + 1, list.length])
      try { read.push(readActivity(await list[i].text(), list[i].name.replace(/\.gpx$/i, ''))) } catch { bad++ }
      // let the page breathe on big exports
      if (i % 20 === 19) await new Promise((r) => setTimeout(r, 0))
    }
    setProgress(null); setSkipped(bad)
    setConfig((c) => {
      const keep = c.activities ?? []
      const seen = new Set(keep.map((a) => `${a.start}|${a.distance}`))
      const merged = [...keep, ...read.filter((a) => !seen.has(`${a.start}|${a.distance}`))].slice(-MAX)
      return { ...c, activities: merged, year: null, titleText: null }
    })
  }

  const steps = [
    {
      id: 'data', label: t.steps.data, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.dataTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.dataLead}</p>
          </div>
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files) }}
            className={`rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${dragging ? 'border-ink bg-paper' : 'border-line bg-white'}`}>
            <input ref={fileRef} type="file" multiple accept=".gpx,application/gpx+xml" className="sr-only" onChange={(e) => { void load(e.target.files); e.target.value = '' }} />
            <button type="button" disabled={!!progress} onClick={() => fileRef.current?.click()} className="btn-ink"><FileUp className="size-4" />{t.upload}</button>
            <p className="mt-2 text-xs text-muted">{t.drop}</p>
          </div>
          {progress && <p className="animate-pulse text-sm text-muted">{t.reading(progress[0], progress[1])}</p>}
          {skipped > 0 && !progress && <p className="text-sm text-rose-700">{t.skipped(skipped)}</p>}
          {config.activities ? (
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">{t.added(config.activities.length)}</span>
              <button type="button" onClick={() => setConfig((c) => ({ ...c, activities: null, year: null }))} className="inline-flex items-center gap-1 text-xs font-medium text-brass hover:text-ink"><X className="size-3.5" />{t.clear}</button>
            </div>
          ) : <p className="text-xs text-muted">{t.demo}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.year}>
              <select value={year} onChange={(e) => set('year', Number(e.target.value))} className="field">
                {years.map(([y, n]) => <option key={y} value={y}>{y} · {n}</option>)}
              </select>
            </Field>
            <Field label={t.sport}>
              <select value={sport} onChange={(e) => set('sport', e.target.value as Sport | 'all')} className="field">
                <option value="all">{t.all}</option>
                {sports.map((s) => <option key={s} value={s}>{t[s]}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t.units}><Segmented value={config.units} onChange={(v) => set('units', v)} options={[['km', 'km'], ['mi', 'mi']]} /></Field>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <div>
            <span className="eyebrow">{t.statsTitle}</span>
            <div className="mt-2 divide-y divide-line rounded-xl border border-line bg-white px-4">
              <Switch checked={config.showCount} onChange={(v) => set('showCount', v)}>{t.count}</Switch>
              <Switch checked={config.showDistance} onChange={(v) => set('showDistance', v)}>{t.distance}</Switch>
              <Switch checked={config.showTime} onChange={(v) => set('showTime', v)}>{t.time}</Switch>
              <Switch checked={config.showClimb} onChange={(v) => set('showClimb', v)}>{t.climb}</Switch>
            </div>
          </div>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'soft', 'text']} />,
    },
    {
      id: 'layout', label: t.steps.layout, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.layoutTitle}</h2>
          <Field label={t.layout}><Segmented value={config.view} onChange={(v) => set('view', v)} options={[['grid', t.grid], ['overlay', t.overlay], ['calendar', t.calendar]]} /></Field>
          {config.view !== 'calendar' && <Slider label={t.weight} value={config.weight} min={0} max={1} step={0.01} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />}
          {config.view === 'grid' && <div className="rounded-xl border border-line bg-white px-4"><Switch checked={config.sameScale} onChange={(v) => set('sameScale', v)}>{t.sameScale}</Switch></div>}
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['activities', 'year', 'sport', 'titleText', 'subtitle', 'lineText']}
      fileName={`year-${year}-${slug(options.title, 'sport')}`} pdfTitle={options.title || 'Year in sport'}
      footer={t.footer(acts.length)} />
  )
}
