import { useCallback, useMemo } from 'react'
import { Dices } from 'lucide-react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Slider, Switch } from '../../components/controls'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, hash128, rng, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'

const APP_ID = 'name-pattern'

const STR = {
  en: {
    steps: { name: 'Name', text: 'Words', style: 'Style', pattern: 'Pattern' },
    loading: 'Spelling it out…',
    nameTitle: 'The name', nameLead: 'A name, a word, a date or a motto. It is turned into a number, and that number draws a pattern only this text makes: the same name always gives the same design.',
    name: 'Name or word', namePh: 'e.g. Emma', variation: 'Variation', shuffle: 'Another one', variationHint: 'Variation 0 is the name’s own pattern; other numbers give its siblings.',
    textLead: 'The title follows the name until you change it. An emptied field is left off the design.',
    subtitlePh: 'Born 3 June 2026', line: 'Detail line', linePh: 'e.g. Our daughter', showCode: 'Show the pattern number',
    patternTitle: 'The pattern', style: 'Style', tiles: 'Tiles', blocks: 'Blocks', rings: 'Rings', spiro: 'Spirograph',
    density: 'Detail', weight: 'Line weight', shape: 'Shape', rect: 'Fill', square: 'Square', circle: 'Circle',
    defaultName: 'Emma', code: (c: string) => `Nº ${c}`,
  },
  nl: {
    steps: { name: 'Naam', text: 'Woorden', style: 'Stijl', pattern: 'Patroon' },
    loading: 'Uitspellen…',
    nameTitle: 'De naam', nameLead: 'Een naam, een woord, een datum of een motto. Het wordt een getal, en dat getal tekent een patroon dat alleen deze tekst geeft: dezelfde naam geeft altijd hetzelfde ontwerp.',
    name: 'Naam of woord', namePh: 'bv. Emma', variation: 'Variatie', shuffle: 'Nog een', variationHint: 'Variatie 0 is het eigen patroon van de naam; andere getallen geven zijn broers en zussen.',
    textLead: 'De titel volgt de naam tot je hem aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    subtitlePh: 'Geboren op 3 juni 2026', line: 'Detailregel', linePh: 'bv. Onze dochter', showCode: 'Patroonnummer tonen',
    patternTitle: 'Het patroon', style: 'Stijl', tiles: 'Tegels', blocks: 'Blokken', rings: 'Ringen', spiro: 'Spirograaf',
    density: 'Detail', weight: 'Lijndikte', shape: 'Vorm', rect: 'Vullen', square: 'Vierkant', circle: 'Cirkel',
    defaultName: 'Emma', code: (c: string) => `Nº ${c}`,
  },
}

type Style = 'tiles' | 'blocks' | 'rings' | 'spiro'
type Shape = 'rect' | 'square' | 'circle'

interface PatternOptions {
  seed: [number, number, number, number]; style: Style; density: number; weight: number; shape: Shape
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

const pick = <T,>(r: () => number, list: T[]) => list[Math.floor(r() * list.length) % list.length]

function renderPattern(canvas: HTMLCanvasElement, width: number, height: number, o: PatternOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const r = rng(o.seed)
  const colours = [pal.ink, pal.accent, pal.accent2, pal.soft]

  // the area the pattern fills
  const round = o.style === 'rings' || o.style === 'spiro'
  const shape: Shape = round && o.shape === 'rect' ? 'circle' : o.shape
  let { x, y, w, h } = L
  if (shape !== 'rect') { const d = Math.min(w, h); x += (w - d) / 2; y += (h - d) / 2; w = h = d }
  const cx = x + w / 2, cy = y + h / 2
  ctx.save()
  ctx.beginPath()
  if (shape === 'circle') ctx.arc(cx, cy, w / 2, 0, Math.PI * 2)
  else ctx.rect(x, y, w, h)
  ctx.clip()

  const cols = Math.max(2, Math.round(o.density))
  const cell = w / cols
  const rows = Math.ceil(h / cell)
  const gy = y + (h - rows * cell) / 2

  if (o.style === 'tiles') {
    // Truchet tiles: two quarter arcs per tile in a random orientation; the corners are sometimes filled
    const lw = cell * 0.12 * o.weight
    const fills = [pal.accent, pal.accent2, pal.soft]
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const tx = x + i * cell, ty = gy + j * cell
      const flip = r() < 0.5
      const corners: [number, number][] = flip ? [[tx, ty], [tx + cell, ty + cell]] : [[tx + cell, ty], [tx, ty + cell]]
      for (const [ax, ay] of corners) {
        if (r() < 0.3) {
          ctx.fillStyle = pick(r, fills)
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.arc(ax, ay, cell / 2, 0, Math.PI * 2); ctx.fill()
        }
      }
      ctx.strokeStyle = pal.ink
      ctx.lineWidth = lw
      for (const [ax, ay] of corners) { ctx.beginPath(); ctx.arc(ax, ay, cell / 2, 0, Math.PI * 2); ctx.stroke() }
    }
  } else if (o.style === 'blocks') {
    // Bauhaus-like blocks: each cell a colour and one simple shape in another colour
    const pad = cell * 0.04 * o.weight
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const tx = x + i * cell + pad / 2, ty = gy + j * cell + pad / 2, s = cell - pad
      const back = r() < 0.35 ? pal.bg : pick(r, colours)
      ctx.fillStyle = back
      ctx.fillRect(tx, ty, s, s)
      const front = pick(r, [pal.bg, ...colours].filter((c) => c !== back))
      ctx.fillStyle = front
      const kind = Math.floor(r() * 6), turn = Math.floor(r() * 4)
      ctx.save()
      ctx.translate(tx + s / 2, ty + s / 2)
      ctx.rotate((turn * Math.PI) / 2)
      ctx.beginPath()
      if (kind === 0) { ctx.moveTo(-s / 2, -s / 2); ctx.arc(-s / 2, -s / 2, s, 0, Math.PI / 2) }
      else if (kind === 1) ctx.arc(0, -s / 2, s / 2, 0, Math.PI)
      else if (kind === 2) ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2)
      else if (kind === 3) { ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, -s / 2); ctx.lineTo(-s / 2, s / 2) }
      else if (kind === 4) { ctx.rect(-s / 2, -s / 2, s, s / 2) }
      else ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
  } else if (o.style === 'rings') {
    // concentric rings broken into arcs of random length and colour
    const n = Math.max(3, Math.round(o.density * 1.4))
    const R = w / 2
    const band = R / (n + 0.6)
    const thick = band * Math.min(0.95, 0.5 * o.weight + 0.2)
    ctx.lineCap = 'butt'
    for (let k = 0; k < n; k++) {
      const rr = band * (k + 1)
      let a = r() * Math.PI * 2
      const endA = a + Math.PI * 2
      const gap = Math.min(0.5, (band * 0.4) / rr)
      while (a < endA - gap) {
        const len = Math.min(endA - a - gap, (0.25 + r() * 1.8) * (1 - k / (n * 2)))
        if (r() > 0.12) {
          ctx.strokeStyle = pick(r, colours)
          ctx.lineWidth = thick * (r() < 0.25 ? 0.45 : 1)
          ctx.beginPath(); ctx.arc(cx, cy, rr, a, a + len); ctx.stroke()
        }
        a += len + gap
      }
    }
    ctx.fillStyle = pal.accent
    ctx.beginPath(); ctx.arc(cx, cy, band * 0.45, 0, Math.PI * 2); ctx.fill()
  } else {
    // spirograph: a few hypotrochoids whose wheel sizes come from the name
    const layers = 2 + Math.floor(r() * 2)
    const R = w / 2 * 0.96
    for (let l = 0; l < layers; l++) {
      const big = 5 + Math.floor(r() * 9)
      let small = 1 + Math.floor(r() * (big - 1))
      if (small === big / 2) small += 1
      const d = 0.4 + r() * 0.9
      const g = gcd(big, small)
      const turns = small / g
      const k = small / big
      // scale so the curve fits the disc: max radius = (1-k) + d*k
      const s = R / ((1 - k) + d * k) * (1 - l * 0.12)
      const rot = r() * Math.PI * 2
      ctx.strokeStyle = [pal.ink, pal.accent, pal.accent2][l % 3]
      ctx.lineWidth = Math.max(0.5, L.unit * 1.6 * o.weight * (12 / Math.max(6, o.density)))
      ctx.globalAlpha = 0.9
      ctx.beginPath()
      const steps = Math.ceil(turns * 720)
      for (let i = 0; i <= steps; i++) {
        const tt = (i / steps) * turns * Math.PI * 2
        const px = (1 - k) * Math.cos(tt) + d * k * Math.cos(((1 - k) / k) * tt)
        const py = (1 - k) * Math.sin(tt) - d * k * Math.sin(((1 - k) / k) * tt)
        const qx = cx + s * (px * Math.cos(rot) - py * Math.sin(rot)), qy = cy + s * (px * Math.sin(rot) + py * Math.cos(rot))
        if (i) ctx.lineTo(qx, qy); else ctx.moveTo(qx, qy)
      }
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
  ctx.restore()
  finishPoster(ctx, L, o, watermark)
}

function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a }

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    name: t.defaultName, variation: 0,
    titleText: null as string | null, subtitle: '', lineText: '', showCode: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'bauhaus', font: 'josefin', colors: {} as Partial<ArtPalette>,
    style: 'blocks' as Style, density: 6, weight: 1, shape: 'square' as Shape,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const key = `${config.name.trim().toLowerCase().normalize('NFC')}|${config.variation}`
  const seed = useMemo(() => hash128(key), [key])
  const code = (seed[0] >>> 16).toString(16).toUpperCase().padStart(4, '0')
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.bauhaus
  const autoTitle = config.name.trim()

  const options = useMemo((): PatternOptions => ({
    seed, style: config.style, density: config.density, weight: config.weight, shape: config.shape,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? autoTitle, subtitle: config.subtitle,
    lines: [config.lineText, config.showCode ? t.code(code) : ''],
  }), [seed, config, theme, autoTitle, code, t])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderPattern(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderPattern(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'name', label: t.steps.name, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.nameTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.nameLead}</p>
          </div>
          <Field label={t.name}><input value={config.name} onChange={(e) => set('name', e.target.value)} placeholder={t.namePh} maxLength={60} className="field font-display text-lg" /></Field>
          <Field label={t.variation} hint={t.variationHint}>
            <div className="flex gap-2">
              <input type="number" min={0} max={9999} value={config.variation} onChange={(e) => { const v = Math.round(Number(e.target.value)); if (Number.isFinite(v) && v >= 0) set('variation', Math.min(9999, v)) }} className="field min-w-0 flex-1" />
              <button type="button" onClick={() => set('variation', config.variation + 1)} className="btn-ghost shrink-0"><Dices className="size-4" />{t.shuffle}</button>
            </div>
          </Field>
          <p className="text-xs tabular-nums text-muted">{t.code(code)}</p>
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={autoTitle} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          <Switch checked={config.showCode} onChange={(v) => set('showCode', v)}>{t.showCode}</Switch>
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'accent2', 'soft', 'text']} />,
    },
    {
      id: 'pattern', label: t.steps.pattern, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.patternTitle}</h2>
          <Field label={t.style}><Segmented value={config.style} onChange={(v) => set('style', v)} options={[['blocks', t.blocks], ['tiles', t.tiles], ['rings', t.rings], ['spiro', t.spiro]]} /></Field>
          <Slider label={t.density} value={config.density} min={2} max={24} step={1} onChange={(v) => set('density', v)} />
          <Slider label={t.weight} value={config.weight} min={0.3} max={2} step={0.05} onChange={(v) => set('weight', v)} format={(v) => `${Math.round(v * 100)}%`} />
          <Field label={t.shape}><Segmented value={config.shape} onChange={(v) => set('shape', v)} options={[['rect', t.rect], ['square', t.square], ['circle', t.circle]]} /></Field>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['name', 'variation', 'titleText', 'subtitle', 'lineText', 'showCode']}
      fileName={`pattern-${slug(config.name, 'name')}`} pdfTitle={options.title || 'Name pattern'}
      footer={t.code(code)} />
  )
}
