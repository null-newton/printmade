import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { fitFont, rgba } from '../star-map/render'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { spell, type Family, type Tile } from './elements'

const APP_ID = 'element-name'

const STR = {
  en: {
    steps: { name: 'Name', text: 'Words', style: 'Style', tiles: 'Tiles' },
    loading: 'Balancing the equation…',
    nameTitle: 'The name', nameLead: 'A name, a word or two names, spelled with the symbols of the periodic table. Each word gets its own row. Letters no element has (like J and Q) get a plain tile.',
    name: 'Name or words', namePh: 'e.g. Nico', made: (n: number) => `Made of ${n} ${n === 1 ? 'element' : 'elements'}`, plain: (s: string) => `No element for: ${s}`,
    textLead: 'An emptied field is left off the design.',
    subtitlePh: 'Born 3 June 2026', line: 'Detail line', linePh: 'e.g. Pure chemistry', showNames: 'List the element names',
    tilesTitle: 'The tiles', fill: 'Tiles', outline: 'Outline', solid: 'Solid', family: 'By family',
    showNumber: 'Atomic number', showMass: 'Atomic mass', showName: 'Element name', gap: 'Space between tiles', round: 'Rounded corners',
  },
  nl: {
    steps: { name: 'Naam', text: 'Woorden', style: 'Stijl', tiles: 'Tegels' },
    loading: 'De vergelijking kloppend maken…',
    nameTitle: 'De naam', nameLead: 'Een naam, een woord of twee namen, gespeld met de symbolen van het periodiek systeem. Elk woord krijgt een eigen rij. Letters zonder element (zoals J en Q) krijgen een gewone tegel.',
    name: 'Naam of woorden', namePh: 'bv. Nico', made: (n: number) => `Gemaakt van ${n} ${n === 1 ? 'element' : 'elementen'}`, plain: (s: string) => `Geen element voor: ${s}`,
    textLead: 'Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Geboren op 3 juni 2026', line: 'Detailregel', linePh: 'bv. Pure chemie', showNames: 'Namen van de elementen opsommen',
    tilesTitle: 'De tegels', fill: 'Tegels', outline: 'Omtrek', solid: 'Vol', family: 'Per familie',
    showNumber: 'Atoomnummer', showMass: 'Atoommassa', showName: 'Naam van het element', gap: 'Ruimte tussen tegels', round: 'Afgeronde hoeken',
  },
}

type Fill = 'outline' | 'solid' | 'family'

interface ElementOptions {
  rows: Tile[][]; lang: 'en' | 'nl'
  fill: Fill; showNumber: boolean; showMass: boolean; showName: boolean; gap: number; round: boolean
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

/** Families grouped onto the palette's colours: metals, non-metals, the rest. */
const familyColor = (f: Family, pal: ArtPalette) =>
  f === 'nonmetal' || f === 'halogen' || f === 'noble' ? pal.accent
    : f === 'metalloid' || f === 'lanthanide' || f === 'actinide' || f === 'unknown' ? pal.accent2
      : pal.ink

function renderElements(canvas: HTMLCanvasElement, width: number, height: number, o: ElementOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  const rows = o.rows.length ? o.rows : [[]]
  const cols = Math.max(1, ...rows.map((r) => r.length))
  const g = o.gap
  const s = Math.min(L.w / (cols + g * (cols - 1)), L.h / (rows.length + g * (rows.length - 1)), L.w / 2.6)
  const step = s * (1 + g)
  const top = L.y + (L.h - (rows.length * step - s * g)) / 2

  rows.forEach((row, r) => {
    const left = L.x + (L.w - (row.length * step - s * g)) / 2
    row.forEach((tile, c) => {
      const x = left + c * step, y = top + r * step
      const radius = o.round ? s * 0.06 : 0
      const lw = Math.max(1, s * 0.022)
      ctx.beginPath()
      ctx.roundRect(x + lw / 2, y + lw / 2, s - lw, s - lw, radius)
      if ('char' in tile) {
        // a letter no element covers: dashed, quieter
        ctx.setLineDash([s * 0.05, s * 0.04])
        ctx.strokeStyle = rgba(pal.ink, 0.5); ctx.lineWidth = lw; ctx.stroke()
        ctx.setLineDash([])
        ctx.fillStyle = rgba(pal.text, 0.6)
        ctx.font = `${font.titleWeight} ${s * 0.46}px ${font.title}`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(tile.char.toUpperCase(), x + s / 2, y + s * 0.52)
        return
      }
      const e = tile.element
      const solid = o.fill !== 'outline'
      const tileColor = o.fill === 'family' ? familyColor(e.family, pal) : pal.ink
      const fg = solid ? pal.bg : pal.ink
      if (solid) { ctx.fillStyle = tileColor; ctx.fill() } else { ctx.strokeStyle = pal.ink; ctx.lineWidth = lw * 1.4; ctx.stroke() }
      ctx.fillStyle = fg
      ctx.textBaseline = 'alphabetic'
      const pad = s * 0.09
      if (o.showNumber) {
        ctx.font = `600 ${s * 0.12}px ${font.body}`
        ctx.textAlign = 'left'
        ctx.fillText(String(e.n), x + pad, y + pad + s * 0.1)
      }
      if (o.showMass) {
        ctx.font = `400 ${s * 0.085}px ${font.body}`
        ctx.textAlign = 'right'
        ctx.fillStyle = rgba(fg, 0.85)
        ctx.fillText(e.mass, x + s - pad, y + pad + s * 0.08)
        ctx.fillStyle = fg
      }
      const symSize = fitFont(ctx, e.symbol, font.title, font.titleWeight, s * 0.5, s * 0.8)
      ctx.font = `${font.titleWeight} ${symSize}px ${font.title}`
      ctx.textAlign = 'center'
      ctx.fillText(e.symbol, x + s / 2, y + s * (o.showName ? 0.64 : 0.7))
      if (o.showName) {
        const name = (o.lang === 'nl' ? e.nl : e.name).toUpperCase()
        const ns = fitFont(ctx, name, font.body, 600, s * 0.085, s - 2 * pad, 0.12)
        ctx.font = `600 ${ns}px ${font.body}`
        ctx.fillStyle = rgba(fg, 0.9)
        const chars = [...name], ws = chars.map((ch) => ctx.measureText(ch).width)
        let cx = x + s / 2 - (ws.reduce((a, b) => a + b, 0) + ns * 0.12 * (chars.length - 1)) / 2
        ctx.textAlign = 'left'
        chars.forEach((ch, i) => { ctx.fillText(ch, cx, y + s - pad); cx += ws[i] + ns * 0.12 })
      }
    })
  })
  finishPoster(ctx, L, o, watermark)
}

export function Studio() {
  const t = useT(STR)
  const { lang } = useLang()
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    name: 'Nico',
    titleText: null as string | null, subtitle: '', lineText: '', showNames: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'paper', font: 'playfair', colors: {} as Partial<ArtPalette>,
    fill: 'family' as Fill, showNumber: true, showMass: true, showName: true, gap: 0.08, round: false,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const rows = useMemo(() => spell(config.name), [config.name])
  const elements = useMemo(() => rows.flat().flatMap((tl) => ('element' in tl ? [tl.element] : [])), [rows])
  const plain = useMemo(() => rows.flat().flatMap((tl) => ('char' in tl ? [tl.char.toUpperCase()] : [])), [rows])
  const namesLine = useMemo(() => elements.map((e) => (lang === 'nl' ? e.nl : e.name)).join(' · '), [elements, lang])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper

  const options = useMemo((): ElementOptions => ({
    rows, lang, fill: config.fill, showNumber: config.showNumber, showMass: config.showMass, showName: config.showName, gap: config.gap, round: config.round,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? '', subtitle: config.subtitle, lines: [config.lineText, config.showNames ? namesLine : ''],
  }), [rows, lang, config, theme, namesLine])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderElements(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderElements(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'name', label: t.steps.name, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.nameTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.nameLead}</p>
          </div>
          <Field label={t.name}><input value={config.name} onChange={(e) => set('name', e.target.value)} placeholder={t.namePh} maxLength={40} className="field font-display text-lg" /></Field>
          <p className="-mt-2 text-xs text-muted">{t.made(elements.length)}{plain.length > 0 && <> · <span className="text-rose-700">{t.plain([...new Set(plain)].join(', '))}</span></>}</p>
          <p className="text-xs text-muted">{namesLine}</p>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle="" subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <Switch checked={config.showNames} onChange={(v) => set('showNames', v)}>{t.showNames}</Switch>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'accent2', 'text']} />,
    },
    {
      id: 'tiles', label: t.steps.tiles, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.tilesTitle}</h2>
          <Field label={t.fill}><Segmented value={config.fill} onChange={(v) => set('fill', v)} options={[['family', t.family], ['solid', t.solid], ['outline', t.outline]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.showNumber} onChange={(v) => set('showNumber', v)}>{t.showNumber}</Switch>
            <Switch checked={config.showMass} onChange={(v) => set('showMass', v)}>{t.showMass}</Switch>
            <Switch checked={config.showName} onChange={(v) => set('showName', v)}>{t.showName}</Switch>
            <Switch checked={config.round} onChange={(v) => set('round', v)}>{t.round}</Switch>
          </div>
          <Slider label={t.gap} value={config.gap} min={0} max={0.4} step={0.01} onChange={(v) => set('gap', v)} format={(v) => `${Math.round(v * 100)}%`} />
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={rows.length ? draw : null} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['name', 'titleText', 'subtitle', 'lineText', 'showNames']}
      fileName={`elements-${slug(config.name, 'name')}`} pdfTitle={config.name || 'Elements'}
      footer={elements.map((e) => e.symbol).join(' · ')} />
  )
}
