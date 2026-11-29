import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { rgba } from '../star-map/render'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, wrap, type ArtLayout, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { familyName, layoutTree, parseTimeline, parseTree, type FamilyNode, type Moment, type Placed } from './layout'

const APP_ID = 'family-tree'

const STR = {
  en: {
    steps: { content: 'Family', text: 'Words', style: 'Style', layout: 'Layout' },
    loading: 'Gathering the family…',
    contentTitle: 'Your family', mode: 'Design', tree: 'Family tree', timeline: 'Timeline',
    treeLead: 'One family per line. Indent children under their parents (two spaces), join partners with “&”, put years in brackets.',
    timelineLead: 'One moment per line: the date, a dash, then what happened.',
    treeStats: (p: number, g: number) => `${p} ${p === 1 ? 'person' : 'people'} · ${g} ${g === 1 ? 'generation' : 'generations'}`,
    timelineStats: (n: number) => `${n} ${n === 1 ? 'moment' : 'moments'}`,
    empty: 'Nothing to draw yet: type a name on the first line.',
    textLead: 'The title follows the family name until you change it. An emptied field is left off the design.',
    subtitlePh: 'Four generations', line: 'Detail line', linePh: 'e.g. Ghent · since 1921',
    layoutTitle: 'The layout', direction: 'Direction', auto: 'Automatic', down: 'Top down', right: 'Left to right',
    connectors: 'Lines', elbow: 'Straight', curve: 'Curved', showDates: 'Show years', size: 'Text size',
    timelineStyle: 'Timeline', split: 'Dates on the left', alternate: 'Alternating',
    family: (n: string) => (n ? `The ${n} family` : 'Our family'), story: 'Our story',
    footer: (n: number) => `${n} names`,
    sampleTree: `Jan Peeters (1921–1999) & Maria Claes (1925–2010)
  Luc Peeters (1950) & Ann De Smet (1952)
    Emma Peeters (1980)
    Noah Peeters (1983) & Lisa Wouters (1984)
      Mila Peeters (2015)
      Lou Peeters (2018)
  Sofie Peeters (1955) & Tom Janssens (1953)
    Lotte Janssens (1985)
    Jonas Janssens (1988)
    Ruben Janssens (1991)`,
    sampleTimeline: `2009 — We met at a friend's birthday in Ghent
2011 — Our first trip together, to Lisbon
2014 — The flat on Veldstraat
2016 — Married on a rainy Saturday in June
2019 — Mila was born
2022 — Lou made us four
2026 — Ten years married`,
  },
  nl: {
    steps: { content: 'Familie', text: 'Woorden', style: 'Stijl', layout: 'Opmaak' },
    loading: 'De familie verzamelen…',
    contentTitle: 'Jouw familie', mode: 'Ontwerp', tree: 'Stamboom', timeline: 'Tijdlijn',
    treeLead: 'Eén gezin per regel. Zet kinderen ingesprongen onder hun ouders (twee spaties), verbind partners met “&”, zet jaartallen tussen haakjes.',
    timelineLead: 'Eén moment per regel: de datum, een streepje, en dan wat er gebeurde.',
    treeStats: (p: number, g: number) => `${p} ${p === 1 ? 'persoon' : 'personen'} · ${g} ${g === 1 ? 'generatie' : 'generaties'}`,
    timelineStats: (n: number) => `${n} ${n === 1 ? 'moment' : 'momenten'}`,
    empty: 'Nog niets te tekenen: typ een naam op de eerste regel.',
    textLead: 'De titel volgt de familienaam tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Vier generaties', line: 'Detailregel', linePh: 'bv. Gent · sinds 1921',
    layoutTitle: 'De opmaak', direction: 'Richting', auto: 'Automatisch', down: 'Van boven naar onder', right: 'Van links naar rechts',
    connectors: 'Lijnen', elbow: 'Recht', curve: 'Gebogen', showDates: 'Jaartallen tonen', size: 'Tekstgrootte',
    timelineStyle: 'Tijdlijn', split: 'Datums links', alternate: 'Afwisselend',
    family: (n: string) => (n ? `Familie ${n}` : 'Onze familie'), story: 'Ons verhaal',
    footer: (n: number) => `${n} namen`,
    sampleTree: `Jan Peeters (1921–1999) & Maria Claes (1925–2010)
  Luc Peeters (1950) & Ann De Smet (1952)
    Emma Peeters (1980)
    Noah Peeters (1983) & Lisa Wouters (1984)
      Mila Peeters (2015)
      Lou Peeters (2018)
  Sofie Peeters (1955) & Tom Janssens (1953)
    Lotte Janssens (1985)
    Jonas Janssens (1988)
    Ruben Janssens (1991)`,
    sampleTimeline: `2009 — Leren kennen op een verjaardag in Gent
2011 — Onze eerste reis samen, naar Lissabon
2014 — Het appartement in de Veldstraat
2016 — Getrouwd op een regenachtige zaterdag in juni
2019 — Mila werd geboren
2022 — Lou maakte ons met vier
2026 — Tien jaar getrouwd`,
  },
}

type Mode = 'tree' | 'timeline'

interface FamilyOptions {
  mode: Mode; roots: FamilyNode[]; moments: Moment[]
  direction: 'auto' | 'down' | 'right'; connectors: 'elbow' | 'curve'; showDates: boolean; size: number
  timelineStyle: 'split' | 'alternate'
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

function renderFamily(canvas: HTMLCanvasElement, width: number, height: number, o: FamilyOptions, watermark?: string) {
  const ctx = begin(canvas, width, height, o.palette.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  if (o.mode === 'tree') drawTree(ctx, L, o)
  else drawTimeline(ctx, L, o)
  finishPoster(ctx, L, o, watermark)
}

// em sizes of the parts of a name box
const NAME = 1, DATES = 0.56, DATES_Y = 1.18, PERSON_H = 1.85, PERSON_H_PLAIN = 1.1, AMP_GAP = 0.7, AMP_ROW = 1.15

function drawTree(ctx: CanvasRenderingContext2D, L: ArtLayout, o: FamilyOptions) {
  if (!o.roots.length) return
  const pal = o.palette
  const font = fontOf(o.font)
  const caps = (s: string) => (font.upper ? s.toUpperCase() : s)
  const nameFont = (px: number) => `${font.titleWeight} ${px * NAME}px ${font.title}`
  const datesFont = (px: number) => `400 ${px * DATES}px ${font.body}`
  // measure at 100 px per em
  const em = (text: string, f: string) => { ctx.font = f; return ctx.measureText(text).width / 100 }
  const ampW = em('&', nameFont(100)) + AMP_GAP
  const widths = new Map<FamilyNode, number[]>()
  const personW = (n: FamilyNode) => {
    let w = widths.get(n)
    if (!w) {
      w = n.people.map((p) => Math.max(em(caps(p.name), nameFont(100)), o.showDates && p.dates ? em(p.dates.toUpperCase(), datesFont(100)) * 1.15 : 0))
      widths.set(n, w)
    }
    return w
  }
  const hasDates = (n: FamilyNode) => o.showDates && n.people.some((p) => p.dates)
  const personH = (n: FamilyNode) => (hasDates(n) ? PERSON_H : PERSON_H_PLAIN)

  const down = layoutTree(o.roots, (n) => ({ breadth: personW(n).reduce((s, w) => s + w, 0) + ampW * (n.people.length - 1), depth: personH(n) }))
  const right = layoutTree(o.roots, (n) => ({ breadth: personH(n) * n.people.length + AMP_ROW * (n.people.length - 1), depth: Math.max(...personW(n)) }), 0.7, 3)
  const fDown = Math.min(L.w / down.breadth, L.h / down.depth)
  const fRight = Math.min(L.h / right.breadth, L.w / right.depth)
  const vertical = o.direction === 'down' || (o.direction === 'auto' && fDown >= fRight * 0.92)
  const T = vertical ? down : right
  const f = Math.min(vertical ? fDown : fRight, L.unit * 46 * o.size)
  const ox = vertical ? L.x + (L.w - T.breadth * f) / 2 : L.x + (L.w - T.depth * f) / 2
  const oy = vertical ? L.y + (L.h - T.depth * f) / 2 : L.y + (L.h - T.breadth * f) / 2
  // (breadth, depth) in em → canvas
  const at = (b: number, d: number): [number, number] => (vertical ? [ox + b * f, oy + d * f] : [ox + d * f, oy + b * f])

  ctx.strokeStyle = rgba(pal.ink, 0.55)
  ctx.lineWidth = Math.max(0.7, f * 0.045)
  ctx.lineCap = 'round'
  const pad = 0.35
  const link = (p: Placed) => {
    if (!p.children.length) return
    const lv = T.levels[p.level], next = T.levels[p.level + 1]
    const from = lv.start + p.depth + pad
    const mid = (lv.start + lv.size + next.start) / 2
    const to = next.start - pad
    ctx.beginPath()
    if (o.connectors === 'elbow') {
      ctx.moveTo(...at(p.b, from)); ctx.lineTo(...at(p.b, mid))
      const bs = [p.b, ...p.children.map((c) => c.b)]
      ctx.moveTo(...at(Math.min(...bs), mid)); ctx.lineTo(...at(Math.max(...bs), mid))
      for (const c of p.children) { ctx.moveTo(...at(c.b, mid)); ctx.lineTo(...at(c.b, to)) }
    } else {
      for (const c of p.children) {
        ctx.moveTo(...at(p.b, from))
        ctx.bezierCurveTo(...at(p.b, mid), ...at(c.b, mid), ...at(c.b, to))
      }
    }
    ctx.stroke()
    p.children.forEach(link)
  }
  T.roots.forEach(link)

  ctx.textBaseline = 'top'
  const drawPerson = (x: number, y: number, name: string, dates: string, align: CanvasTextAlign) => {
    ctx.textAlign = align
    ctx.fillStyle = pal.text
    ctx.font = nameFont(f)
    ctx.fillText(caps(name), x, y)
    if (o.showDates && dates) {
      ctx.font = datesFont(f)
      ctx.fillStyle = rgba(pal.text, 0.65)
      ctx.fillText(dates.toUpperCase(), x, y + DATES_Y * f)
    }
  }
  const node = (p: Placed) => {
    const lv = T.levels[p.level]
    const ws = personW(p.node)
    if (vertical) {
      let x = ox + (p.b - p.breadth / 2) * f
      const y = oy + lv.start * f
      p.node.people.forEach((person, i) => {
        drawPerson(x + (ws[i] * f) / 2, y, person.name, person.dates, 'center')
        x += ws[i] * f
        if (i < p.node.people.length - 1) {
          ctx.font = nameFont(f); ctx.fillStyle = pal.accent; ctx.textAlign = 'center'
          ctx.fillText('&', x + (ampW * f) / 2, y)
          x += ampW * f
        }
      })
    } else {
      const x = ox + lv.start * f
      let y = oy + (p.b - p.breadth / 2) * f
      const h = personH(p.node)
      p.node.people.forEach((person, i) => {
        drawPerson(x, y, person.name, person.dates, 'left')
        y += h * f
        if (i < p.node.people.length - 1) {
          // the "&" gets its own row between the partners, centred in it
          ctx.font = `${font.titleWeight} ${f * 0.62}px ${font.title}`; ctx.fillStyle = pal.accent; ctx.textAlign = 'left'
          ctx.textBaseline = 'middle'
          ctx.fillText('&', x, y + (AMP_ROW * f) / 2 - (h - (hasDates(p.node) ? DATES_Y + DATES : NAME)) * f / 2)
          ctx.textBaseline = 'top'
          y += AMP_ROW * f
        }
      })
    }
    p.children.forEach(node)
  }
  T.roots.forEach(node)
}

function drawTimeline(ctx: CanvasRenderingContext2D, L: ArtLayout, o: FamilyOptions) {
  const list = o.moments
  if (!list.length) return
  const pal = o.palette
  const font = fontOf(o.font)
  const alt = o.timelineStyle === 'alternate'
  let lineX = L.cx
  const sideGap = L.w * 0.035
  const dateFont = (f: number) => `${font.titleWeight} ${f * 1.05}px ${font.title}`
  const textFont = (f: number) => `400 ${f}px ${font.body}`

  // shrink the text until every moment fits the height (and the dates a third of the width)
  let f = L.unit * 44 * o.size
  let blocks: { lines: string[]; h: number }[] = []
  let total = 0
  for (let i = 0; i < 40; i++) {
    ctx.font = dateFont(f)
    const widest = alt ? 0 : Math.max(0, ...list.map((m) => ctx.measureText(m.date).width))
    const textW = alt ? L.w / 2 - sideGap * 1.5 : L.w - widest - 2 * sideGap
    ctx.font = textFont(f)
    blocks = list.map((m) => {
      const lines = wrap(ctx, m.text, textW)
      const h = alt ? (m.date ? f * 1.5 : 0) + lines.length * f * 1.35 : Math.max(f * 1.35, lines.length * f * 1.35)
      return { lines, h }
    })
    total = blocks.reduce((s, b) => s + b.h, 0) + f * 1.3 * (list.length - 1)
    if (total <= L.h && widest <= L.w / 3) break
    f *= 0.93
  }
  if (!alt) {
    // centre dates + line + text as one group when the text doesn't use the full width
    ctx.font = dateFont(f)
    const widest = Math.max(0, ...list.map((m) => ctx.measureText(m.date).width))
    ctx.font = textFont(f)
    const longest = Math.max(0, ...blocks.flatMap((b) => b.lines.map((l) => ctx.measureText(l).width)))
    const groupW = widest + 2 * sideGap + longest
    lineX = L.cx - groupW / 2 + widest + sideGap
  }
  const top = L.y + Math.max(0, (L.h - total) / 2)
  ctx.strokeStyle = rgba(pal.ink, 0.5)
  ctx.lineWidth = Math.max(0.7, f * 0.06)
  ctx.beginPath(); ctx.moveTo(lineX, top - f * 0.6); ctx.lineTo(lineX, top + total + f * 0.2); ctx.stroke()

  ctx.textBaseline = 'top'
  let y = top
  list.forEach((m, i) => {
    const b = blocks[i]
    const left = alt && i % 2 === 1
    const dotY = y + f * 0.62
    ctx.fillStyle = pal.accent
    ctx.beginPath(); ctx.arc(lineX, dotY, f * 0.28, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = pal.bg; ctx.lineWidth = f * 0.1; ctx.stroke()
    if (alt) {
      const x = left ? lineX - sideGap : lineX + sideGap
      ctx.textAlign = left ? 'right' : 'left'
      let ty = y
      if (m.date) { ctx.font = dateFont(f); ctx.fillStyle = pal.accent; ctx.fillText(m.date, x, ty - f * 0.05); ty += f * 1.5 }
      ctx.font = textFont(f); ctx.fillStyle = pal.text
      b.lines.forEach((line, k) => ctx.fillText(line, x, ty + k * f * 1.35))
    } else {
      ctx.font = dateFont(f); ctx.fillStyle = pal.accent; ctx.textAlign = 'right'
      ctx.fillText(m.date, lineX - sideGap, y - f * 0.05)
      ctx.font = textFont(f); ctx.fillStyle = pal.text; ctx.textAlign = 'left'
      b.lines.forEach((line, k) => ctx.fillText(line, lineX + sideGap, y + f * 0.1 + k * f * 1.35))
    }
    y += b.h + f * 1.3
  })
}

const countPeople = (ns: FamilyNode[]): number => ns.reduce((s, n) => s + n.people.length + countPeople(n.children), 0)
const depthOf = (ns: FamilyNode[]): number => (ns.length ? 1 + Math.max(...ns.map((n) => depthOf(n.children))) : 0)

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    mode: 'tree' as Mode, treeText: t.sampleTree, timelineText: t.sampleTimeline,
    titleText: null as string | null, subtitle: '', lineText: '',
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    direction: 'auto' as FamilyOptions['direction'], connectors: 'elbow' as FamilyOptions['connectors'], showDates: true, size: 1,
    timelineStyle: 'split' as FamilyOptions['timelineStyle'],
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const roots = useMemo(() => parseTree(config.treeText), [config.treeText])
  const moments = useMemo(() => parseTimeline(config.timelineText), [config.timelineText])
  const people = countPeople(roots)
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const autoTitle = config.mode === 'tree' ? t.family(familyName(roots)) : t.story
  const empty = config.mode === 'tree' ? !roots.length : !moments.length

  const options = useMemo((): FamilyOptions => ({
    mode: config.mode, roots, moments,
    direction: config.direction, connectors: config.connectors, showDates: config.showDates, size: config.size, timelineStyle: config.timelineStyle,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle, lines: [config.lineText],
  }), [config, roots, moments, theme, autoTitle])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderFamily(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderFamily(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const tree = config.mode === 'tree'
  const steps = [
    {
      id: 'content', label: t.steps.content, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.contentTitle}</h2>
          <Field label={t.mode}><Segmented value={config.mode} onChange={(v) => setConfig((c) => ({ ...c, mode: v, titleText: null }))} options={[['tree', t.tree], ['timeline', t.timeline]]} /></Field>
          <p className="text-sm text-muted">{tree ? t.treeLead : t.timelineLead}</p>
          <textarea value={tree ? config.treeText : config.timelineText} spellCheck={false} rows={14}
            onChange={(e) => set(tree ? 'treeText' : 'timelineText', e.target.value)}
            onKeyDown={(e) => {
              // Tab indents instead of leaving the field
              if (e.key !== 'Tab' || !tree) return
              e.preventDefault()
              const el = e.currentTarget, s = el.selectionStart, v = el.value
              const next = v.slice(0, s) + '  ' + v.slice(el.selectionEnd)
              set('treeText', next)
              requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 2 })
            }}
            className="field min-h-[18rem] font-mono text-[13px] leading-relaxed" />
          <p className={`text-xs ${empty ? 'text-rose-700' : 'text-muted'}`}>{empty ? t.empty : tree ? t.treeStats(people, depthOf(roots)) : t.timelineStats(moments.length)}</p>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={empty ? null : drawThumb} colorKeys={['bg', 'ink', 'accent', 'text']} />,
    },
    {
      id: 'layout', label: t.steps.layout, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.layoutTitle}</h2>
          {tree ? <>
            <Field label={t.direction}><Segmented value={config.direction} onChange={(v) => set('direction', v)} options={[['auto', t.auto], ['down', t.down], ['right', t.right]]} /></Field>
            <Field label={t.connectors}><Segmented value={config.connectors} onChange={(v) => set('connectors', v)} options={[['elbow', t.elbow], ['curve', t.curve]]} /></Field>
            <Switch checked={config.showDates} onChange={(v) => set('showDates', v)}>{t.showDates}</Switch>
          </> : (
            <Field label={t.timelineStyle}><Segmented value={config.timelineStyle} onChange={(v) => set('timelineStyle', v)} options={[['split', t.split], ['alternate', t.alternate]]} /></Field>
          )}
          <Slider label={t.size} value={config.size} min={0.4} max={1.6} step={0.05} onChange={(v) => set('size', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={empty ? null : draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['mode', 'treeText', 'timelineText', 'titleText', 'subtitle', 'lineText']}
      fileName={`${tree ? 'family-tree' : 'timeline'}-${slug(options.title, 'family')}`} pdfTitle={options.title || (tree ? 'Family tree' : 'Timeline')}
      footer={tree ? t.footer(people) : t.timelineStats(moments.length)} />
  )
}
