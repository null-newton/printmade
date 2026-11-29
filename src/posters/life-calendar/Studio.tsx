import { useCallback, useMemo } from 'react'
import { Plus, X } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { rgba } from '../star-map/render'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'

const APP_ID = 'life-calendar'
const DAY = 86_400_000

const STR = {
  en: {
    steps: { life: 'Life', text: 'Words', style: 'Style', grid: 'Grid' },
    loading: 'Counting the weeks…',
    lifeTitle: 'A life', lifeLead: 'Every row is a year of a life, every mark a week (or a month). The ones lived are filled in, and the moments that mattered are marked.',
    birth: 'Born on', asOf: 'Filled in up to', today: 'Today', asOfHint: 'Leave empty to fill in up to today.', years: 'Years in the design',
    milestones: 'Milestones', add: 'Add a milestone', date: 'Date', what: 'What happened', whatPh: 'e.g. Moved to Ghent', remove: 'Remove', before: 'Before the birth date: not shown.',
    textLead: 'The title follows the grid until you change it. An emptied field is left off the design.',
    subtitlePh: 'Emma Peeters', line: 'Detail line', linePh: 'e.g. So far, so good', showBorn: 'Show the birth date', showLived: 'Show how many weeks are lived',
    gridTitle: 'The grid', unit: 'Each mark is', week: 'A week', month: 'A month', mark: 'Mark', circle: 'Circle', square: 'Square',
    future: 'Weeks to come', outline: 'Outline', faint: 'Faint', labels: 'Name the milestones', labelPrefix: 'Before each name', year: 'Year', age: 'Age', none: 'Nothing',
    axes: 'Ages and week numbers', spacing: 'Space between marks',
    weeksTitle: 'A life in weeks', monthsTitle: 'A life in months',
    bornOn: (d: string) => `Born ${d}`, lived: (n: string, u: 'week' | 'month') => `${n} ${u}s lived`, ageShort: (n: number) => `age ${n}`,
    footer: (n: string, u: 'week' | 'month') => `${n} ${u}s`,
    sample: [['2008-06-30', 'Graduated'], ['2015-09-12', 'Married'], ['2019-02-03', 'Became a parent']],
  },
  nl: {
    steps: { life: 'Leven', text: 'Woorden', style: 'Stijl', grid: 'Raster' },
    loading: 'De weken tellen…',
    lifeTitle: 'Een leven', lifeLead: 'Elke rij is een levensjaar, elk teken een week (of een maand). De geleefde zijn ingekleurd, en de momenten die ertoe deden zijn gemarkeerd.',
    birth: 'Geboren op', asOf: 'Ingekleurd tot', today: 'Vandaag', asOfHint: 'Laat leeg om tot vandaag in te kleuren.', years: 'Jaren in het ontwerp',
    milestones: 'Mijlpalen', add: 'Mijlpaal toevoegen', date: 'Datum', what: 'Wat er gebeurde', whatPh: 'bv. Verhuisd naar Gent', remove: 'Verwijderen', before: 'Voor de geboortedatum: niet getoond.',
    textLead: 'De titel volgt het raster tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Emma Peeters', line: 'Detailregel', linePh: 'bv. Tot nu toe, zo goed', showBorn: 'Geboortedatum tonen', showLived: 'Tonen hoeveel weken geleefd zijn',
    gridTitle: 'Het raster', unit: 'Elk teken is', week: 'Een week', month: 'Een maand', mark: 'Teken', circle: 'Cirkel', square: 'Vierkant',
    future: 'Komende weken', outline: 'Omtrek', faint: 'Vaag', labels: 'Mijlpalen benoemen', labelPrefix: 'Voor elke naam', year: 'Jaar', age: 'Leeftijd', none: 'Niets',
    axes: 'Leeftijden en weeknummers', spacing: 'Ruimte tussen tekens',
    weeksTitle: 'Een leven in weken', monthsTitle: 'Een leven in maanden',
    bornOn: (d: string) => `Geboren ${d}`, lived: (n: string, u: 'week' | 'month') => `${n} ${u === 'week' ? 'weken' : 'maanden'} geleefd`, ageShort: (n: number) => `${n} jaar`,
    footer: (n: string, u: 'week' | 'month') => `${n} ${u === 'week' ? 'weken' : 'maanden'}`,
    sample: [['2008-06-30', 'Afgestudeerd'], ['2015-09-12', 'Getrouwd'], ['2019-02-03', 'Ouder geworden']],
  },
}

type Unit = 'week' | 'month'
interface Milestone { id: string; date: string; label: string }

const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Number.isFinite(y) && m && d ? { y, m, d } : null }
const todayIso = () => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` }

/** Row (year of life) and column (week or month within it) of a date, counted from the birthday. */
function cellOf(birth: { y: number; m: number; d: number }, iso: string, unit: Unit): { row: number; col: number } | null {
  const p = parse(iso)
  if (!p) return null
  let years = p.y - birth.y
  if (p.m < birth.m || (p.m === birth.m && p.d < birth.d)) years--
  if (years < 0) return null
  if (unit === 'week') {
    const anniv = Date.UTC(birth.y + years, birth.m - 1, birth.d)
    return { row: years, col: Math.min(51, Math.floor((Date.UTC(p.y, p.m - 1, p.d) - anniv) / DAY / 7)) }
  }
  const months = (p.y - birth.y) * 12 + p.m - birth.m - (p.d < birth.d ? 1 : 0)
  return { row: Math.floor(months / 12), col: months % 12 }
}

interface LifeOptions {
  unit: Unit; years: number; now: { row: number; col: number } | null
  marks: { row: number; col: number; label: string; prefix: string }[]
  dot: 'circle' | 'square'; future: 'outline' | 'faint'; labels: boolean; axes: boolean; spacing: number
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

function renderLife(canvas: HTMLCanvasElement, width: number, height: number, o: LifeOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  const cols = o.unit === 'week' ? 52 : 12, rows = o.years
  const labelled = o.labels && o.marks.length > 0
  const gutter = o.axes ? 0.06 : 0
  const labelW = labelled ? 0.3 : 0
  const header = o.axes ? 0.03 : 0
  const cell = Math.min((L.w * (1 - gutter - labelW)) / cols, (L.h * (1 - header)) / rows)
  const gridW = cell * cols, gridH = cell * rows
  const groupW = gridW + L.w * (gutter + labelW)
  const gx = L.x + (L.w - groupW) / 2 + L.w * gutter
  const gy = L.y + L.h * header + (L.h * (1 - header) - gridH) / 2
  const s = cell * (1 - o.spacing)
  const lw = Math.max(0.6, s * 0.1)
  const before = (r: number, c: number) => o.now && (r < o.now.row || (r === o.now.row && c < o.now.col))
  const markAt = new Set(o.marks.map((m) => m.row * cols + m.col))

  const shape = (cx: number, cy: number, size: number) => {
    ctx.beginPath()
    if (o.dot === 'circle') ctx.arc(cx, cy, size / 2, 0, Math.PI * 2)
    else ctx.roundRect(cx - size / 2, cy - size / 2, size, size, size * 0.12)
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = gx + (c + 0.5) * cell, cy = gy + (r + 0.5) * cell
    if (markAt.has(r * cols + c)) { ctx.fillStyle = pal.accent; shape(cx, cy, s * 1.05); ctx.fill(); continue }
    if (before(r, c)) { ctx.fillStyle = pal.ink; shape(cx, cy, s); ctx.fill() }
    else if (o.future === 'faint') { ctx.fillStyle = pal.soft; shape(cx, cy, s); ctx.fill() }
    else { ctx.strokeStyle = pal.soft; ctx.lineWidth = lw; shape(cx, cy, s - lw); ctx.stroke() }
  }
  if (o.now && o.now.row < rows) {
    const cx = gx + (o.now.col + 0.5) * cell, cy = gy + (o.now.row + 0.5) * cell
    ctx.strokeStyle = pal.accent; ctx.lineWidth = Math.max(1, s * 0.16)
    shape(cx, cy, s * 0.95); ctx.stroke()
  }

  if (o.axes) {
    const size = Math.max(5, Math.min(cell * 1.6, L.unit * 18))
    ctx.font = `400 ${size}px ${font.body}`
    ctx.fillStyle = rgba(pal.text, 0.6)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    for (let r = 0; r < rows; r += 5) if (r % 10 === 0 || cell > size * 1.4) ctx.fillText(String(r), gx - cell * 0.8, gy + (r + 0.5) * cell)
    ctx.textAlign = 'center'
    const ticks = o.unit === 'week' ? [1, 10, 20, 30, 40, 52] : [1, 3, 6, 9, 12]
    for (const c of ticks) ctx.fillText(String(c), gx + (c - 0.5) * cell, gy - size * 0.9)
  }

  if (labelled) {
    const size = Math.max(6, Math.min(L.unit * 30, Math.max(cell * 1.2, L.unit * 21)))
    const lh = size * 1.45
    const lx = gx + gridW + L.w * 0.045
    const maxW = L.x + L.w - lx
    const items = [...o.marks].filter((m) => m.row < rows).sort((a, b) => a.row * cols + a.col - (b.row * cols + b.col))
      .map((m) => ({ ...m, want: gy + (m.row + 0.5) * cell, y: 0 }))
    let prev = -Infinity
    for (const it of items) { it.y = Math.max(it.want, prev + lh); prev = it.y }
    let next = gy + gridH - lh / 2
    for (let i = items.length - 1; i >= 0; i--) { items[i].y = Math.min(items[i].y, next); next = items[i].y - lh }
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    for (const it of items) {
      ctx.strokeStyle = rgba(pal.accent, 0.7)
      ctx.lineWidth = Math.max(0.6, L.unit * 1.2)
      ctx.beginPath()
      ctx.moveTo(gx + gridW + cell * 0.4, it.want)
      ctx.lineTo(lx - L.w * 0.025, it.want)
      ctx.lineTo(lx - L.w * 0.008, it.y)
      ctx.stroke()
      let x = lx
      if (it.prefix) {
        ctx.font = `600 ${size * 0.8}px ${font.body}`
        ctx.fillStyle = pal.accent
        ctx.fillText(it.prefix, x, it.y)
        x += ctx.measureText(it.prefix).width + size * 0.45
      }
      ctx.font = `400 ${size}px ${font.body}`
      ctx.fillStyle = pal.text
      let text = it.label
      while (text.length > 1 && ctx.measureText(text).width > maxW - (x - lx)) text = text.slice(0, -2) + '…'
      ctx.fillText(text, x, it.y)
    }
  }
  finishPoster(ctx, L, o, watermark)
}

export function Studio() {
  const t = useT(STR)
  const { locale } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    birth: '1990-05-14', asOf: '', years: 90,
    milestones: STR.en.sample.map(([date], i) => ({ id: `m${i}`, date, label: t.sample[i][1] })) as Milestone[],
    titleText: null as string | null, subtitle: '', lineText: '', showBorn: true, showLived: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    unit: 'week' as Unit, dot: 'circle' as LifeOptions['dot'], future: 'outline' as LifeOptions['future'], labels: true, prefix: 'year' as 'year' | 'age' | 'none', axes: true, spacing: 0.3,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const birth = useMemo(() => parse(config.birth), [config.birth])
  const asOf = config.asOf || todayIso()
  const years = Math.round(Math.min(110, Math.max(20, config.years)))
  const now = useMemo(() => (birth ? cellOf(birth, asOf, config.unit) : null), [birth, asOf, config.unit])
  const cols = config.unit === 'week' ? 52 : 12
  const lived = now ? Math.min(years * cols, now.row * cols + now.col) : 0
  const fmtDate = (iso: string) => { const p = parse(iso); return p ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(Date.UTC(p.y, p.m - 1, p.d)) : '' }
  const bornText = t.bornOn(fmtDate(config.birth))
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const autoTitle = config.unit === 'week' ? t.weeksTitle : t.monthsTitle

  const marks = useMemo(() => {
    if (!birth) return []
    return config.milestones.flatMap((m) => {
      const c = cellOf(birth, m.date, config.unit)
      const p = parse(m.date)
      if (!c || !p) return []
      return [{ ...c, label: m.label, prefix: config.prefix === 'year' ? String(p.y) : config.prefix === 'age' ? t.ageShort(c.row) : '' }]
    })
  }, [birth, config.milestones, config.unit, config.prefix, t])

  const options = useMemo((): LifeOptions => ({
    unit: config.unit, years, now, marks,
    dot: config.dot, future: config.future, labels: config.labels, axes: config.axes, spacing: config.spacing,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.lineText, config.showBorn ? bornText : '', config.showLived && now ? t.lived(lived.toLocaleString(locale), config.unit) : ''],
  }), [config, years, now, marks, theme, autoTitle, bornText, lived, locale, t])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderLife(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderLife(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const editMilestone = (id: string, patch: Partial<Milestone>) => setConfig((c) => ({ ...c, milestones: c.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))

  const steps = [
    {
      id: 'life', label: t.steps.life, content: <>
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.lifeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.lifeLead}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.birth}><input type="date" value={config.birth} onChange={(e) => e.target.value && set('birth', e.target.value)} className="field" /></Field>
            <Field label={t.asOf}>
              <input type="date" value={config.asOf} onChange={(e) => set('asOf', e.target.value)} className="field" />
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted">{t.asOfHint}{config.asOf && <> · <button type="button" onClick={() => set('asOf', '')} className="font-medium text-brass hover:text-ink">{t.today}</button></>}</p>
          <Slider label={t.years} value={years} min={20} max={110} step={1} onChange={(v) => set('years', v)} />
        </Section>
        <Section title={t.milestones}>
          {config.milestones.map((m) => {
            const outside = birth && !cellOf(birth, m.date, config.unit)
            return (
              <div key={m.id} className="space-y-1.5">
                <div className="flex gap-2">
                  <input type="date" value={m.date} onChange={(e) => e.target.value && editMilestone(m.id, { date: e.target.value })} aria-label={t.date} className="field w-[9.5rem] shrink-0" />
                  <input value={m.label} onChange={(e) => editMilestone(m.id, { label: e.target.value })} placeholder={t.whatPh} aria-label={t.what} maxLength={60} className="field min-w-0 flex-1" />
                  <button type="button" onClick={() => setConfig((c) => ({ ...c, milestones: c.milestones.filter((x) => x.id !== m.id) }))} title={t.remove} aria-label={t.remove} className="shrink-0 px-1 text-muted hover:text-rose-700"><X className="size-4" /></button>
                </div>
                {outside && <p className="text-xs text-rose-700">{t.before}</p>}
              </div>
            )
          })}
          <button type="button" onClick={() => setConfig((c) => ({ ...c, milestones: [...c.milestones, { id: Math.random().toString(36).slice(2, 9), date: todayIso(), label: '' }] }))} className="btn-ghost w-full"><Plus className="size-4" />{t.add}</button>
        </Section>
      </>,
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showBorn} onChange={(v) => set('showBorn', v)}>{t.showBorn}</Switch>
            <Switch checked={config.showLived} onChange={(v) => set('showLived', v)}>{t.showLived}</Switch>
          </div>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'soft', 'accent', 'text']} />,
    },
    {
      id: 'grid', label: t.steps.grid, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.gridTitle}</h2>
          <Field label={t.unit}><Segmented value={config.unit} onChange={(v) => set('unit', v)} options={[['week', t.week], ['month', t.month]]} /></Field>
          <Field label={t.mark}><Segmented value={config.dot} onChange={(v) => set('dot', v)} options={[['circle', t.circle], ['square', t.square]]} /></Field>
          <Field label={t.future}><Segmented value={config.future} onChange={(v) => set('future', v)} options={[['outline', t.outline], ['faint', t.faint]]} /></Field>
          <Slider label={t.spacing} value={config.spacing} min={0.05} max={0.6} step={0.01} onChange={(v) => set('spacing', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.labels} onChange={(v) => set('labels', v)}>{t.labels}</Switch>
            <Switch checked={config.axes} onChange={(v) => set('axes', v)}>{t.axes}</Switch>
          </div>
          {config.labels && <Field label={t.labelPrefix}><Segmented value={config.prefix} onChange={(v) => set('prefix', v)} options={[['year', t.year], ['age', t.age], ['none', t.none]]} /></Field>}
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={birth ? draw : null} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['birth', 'asOf', 'years', 'milestones', 'titleText', 'subtitle', 'lineText', 'showBorn', 'showLived']}
      fileName={`life-calendar-${slug(config.subtitle || config.birth, 'life')}`} pdfTitle={options.title || 'Life calendar'}
      footer={t.footer((years * cols).toLocaleString(locale), config.unit)} />
  )
}
