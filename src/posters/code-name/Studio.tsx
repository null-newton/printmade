import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useT } from '../../i18n/LanguageContext'
import { Field, Section, Segmented, Switch } from '../../components/controls'
import { FONTS, rgba } from '../star-map/render'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, artLayout, begin, finishPoster, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep, TextStep } from '../personal/ui'
import { codeLine, encode, type Code, type Glyph } from './codes'

const APP_ID = 'code-name'

const STR = {
  en: {
    steps: { name: 'Name', text: 'Words', style: 'Style', marks: 'Marks' },
    loading: 'Tapping it out…',
    nameTitle: 'The name', nameLead: 'A name, a date or a word or two, written in Morse code, in braille or in the ones and zeros a computer keeps it as.',
    name: 'Name or words', namePh: 'e.g. Nico', code: 'Code', morse: 'Morse', braille: 'Braille', binary: 'Binary',
    missing: (s: string) => `No ${s} for: `,
    textLead: 'The detail line and the code line can be left off. An emptied field is left off the design.', subtitlePh: 'Born 3 June 2026',
    line: 'Detail line', linePh: 'e.g. Spelled in Morse', showCode: 'Print the code as a line of text',
    marksTitle: 'The marks', layout: 'Layout', columns: 'Columns', rows: 'Rows', circle: 'Circle',
    letters: 'Show the letters', twoTone: 'Two colours', morseStyle: 'Morse marks', round: 'Round', bar: 'Square',
    bitStyle: 'Bits as', squares: 'Squares', dots: 'Dots', digits: '1 and 0', empty: 'Show the flat dots of each cell',
    footer: (n: number, code: string) => `${n} ${n === 1 ? 'character' : 'characters'} in ${code}`,
  },
  nl: {
    steps: { name: 'Naam', text: 'Woorden', style: 'Stijl', marks: 'Tekens' },
    loading: 'Uittikken…',
    nameTitle: 'De naam', nameLead: 'Een naam, een datum of een woord of twee, geschreven in morse, in braille of in de enen en nullen waarin een computer het bewaart.',
    name: 'Naam of woorden', namePh: 'bv. Nico', code: 'Code', morse: 'Morse', braille: 'Braille', binary: 'Binair',
    missing: (s: string) => `Geen ${s} voor: `,
    textLead: 'De detailregel en de coderegel kunnen weg. Een leeggemaakt veld komt niet in het ontwerp.', subtitlePh: 'Geboren op 3 juni 2026',
    line: 'Detailregel', linePh: 'bv. Gespeld in morse', showCode: 'De code als tekstregel afdrukken',
    marksTitle: 'De tekens', layout: 'Opmaak', columns: 'Kolommen', rows: 'Rijen', circle: 'Cirkel',
    letters: 'Letters tonen', twoTone: 'Twee kleuren', morseStyle: 'Morsetekens', round: 'Rond', bar: 'Hoekig',
    bitStyle: 'Bits als', squares: 'Vierkantjes', dots: 'Bolletjes', digits: '1 en 0', empty: 'De vlakke punten van elke cel tonen',
    footer: (n: number, code: string) => `${n} ${n === 1 ? 'teken' : 'tekens'} in ${code}`,
  },
}

type Layout = 'columns' | 'rows' | 'circle'

interface CodeOptions {
  words: Glyph[][]; code: Code
  layout: Layout; letters: boolean; twoTone: boolean; morseStyle: 'round' | 'bar'; bitStyle: 'squares' | 'dots' | 'digits'; empty: boolean
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

// ---------- one glyph's marks, along +x from 0, centred on y = 0, in units of the mark size d ----------

const BRAILLE_W = 2.65, BRAILLE_H = 4.3, BIT_GAP = 0.35

/** Length of a glyph's marks along the axis (`upright` = the axis runs down the page). */
function marksLen(g: Glyph, code: Code, upright: boolean) {
  if (!g.marks) return 0
  if (code === 'braille') return upright ? BRAILLE_H : BRAILLE_W
  if (code === 'binary') return 8 + 7 * BIT_GAP
  return [...g.marks].reduce((a, m) => a + (m === '-' ? 3 : 1), 0) + g.marks.length - 1
}

/** Width across the axis. */
const marksThick = (code: Code, upright: boolean) => code === 'braille' ? (upright ? BRAILLE_W : BRAILLE_H) : 1

/** Draw at the current origin along +x; `angle` is the frame's rotation so braille and digits stay upright. */
function drawMarks(ctx: CanvasRenderingContext2D, g: Glyph, d: number, angle: number, o: CodeOptions) {
  const pal = o.palette
  const one = pal.ink, two = o.twoTone ? pal.accent : pal.ink
  if (o.code === 'morse') {
    let x = 0
    for (const m of g.marks) {
      const len = m === '-' ? 3 * d : d
      ctx.fillStyle = m === '-' ? two : one
      ctx.beginPath()
      if (o.morseStyle === 'round') ctx.roundRect(x, -d / 2, len, d, d / 2)
      else ctx.rect(x, -d / 2, len, d)
      ctx.fill()
      x += len + d
    }
  } else if (o.code === 'binary') {
    const mono = FONTS.mono
    ;[...g.marks].forEach((b, i) => {
      const x = i * d * (1 + BIT_GAP)
      const on = b === '1'
      if (o.bitStyle === 'digits') {
        ctx.save(); ctx.translate(x + d / 2, 0); ctx.rotate(-angle)
        ctx.font = `${on ? 700 : 400} ${d * 1.25}px ${mono.title}`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillStyle = on ? two : rgba(one, 0.42)
        ctx.fillText(b, 0, d * 0.06)
        ctx.restore()
        return
      }
      const lw = d * 0.13
      ctx.beginPath()
      if (o.bitStyle === 'dots') ctx.arc(x + d / 2, 0, on ? d / 2 : d / 2 - lw / 2, 0, Math.PI * 2)
      else if (on) ctx.rect(x, -d / 2, d, d)
      else ctx.rect(x + lw / 2, -d / 2 + lw / 2, d - lw, d - lw)
      if (on) { ctx.fillStyle = two; ctx.fill() } else { ctx.strokeStyle = rgba(one, 0.45); ctx.lineWidth = lw; ctx.stroke() }
    })
  } else {
    const upright = Math.abs(Math.sin(angle)) > 0.5
    ctx.save()
    ctx.translate((upright ? BRAILLE_H : BRAILLE_W) * d / 2, 0)
    ctx.rotate(-angle)
    const p = 1.65 * d
    for (let dot = 1; dot <= 6; dot++) {
      const col = dot > 3 ? 1 : 0, row = (dot - 1) % 3
      const x = (col - 0.5) * p, y = (row - 1) * p
      const raised = g.marks.includes(String(dot))
      if (!raised && !o.empty) continue
      ctx.beginPath()
      ctx.arc(x, y, raised ? d / 2 : d * 0.16, 0, Math.PI * 2)
      ctx.fillStyle = raised ? (g.sign ? rgba(one, 0.5) : two) : rgba(one, 0.25)
      ctx.fill()
    }
    ctx.restore()
  }
}

function renderCode(canvas: HTMLCanvasElement, width: number, height: number, o: CodeOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  const words = o.words
  const label = (g: Glyph) => (g.sign ? '#' : font.upper && o.code !== 'binary' ? g.char.toUpperCase() : g.char)
  const letter = (g: Glyph, x: number, y: number, size: number, align: CanvasTextAlign = 'center') => {
    if (!o.letters) return
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.fillStyle = g.sign ? rgba(pal.text, 0.4) : pal.text
    ctx.textAlign = align; ctx.textBaseline = 'alphabetic'
    ctx.fillText(label(g), x, y)
  }
  // d per unit of layout pitch: how big a mark is next to its letter
  const dk = o.code === 'braille' ? 0.28 : o.code === 'binary' ? 0.3 : 0.26

  if (words.length && o.layout === 'columns') {
    // letters across, the code hanging under each one
    const cols = Math.max(...words.map((w) => w.length))
    const maxLen = Math.max(1, ...words.flat().map((g) => marksLen(g, o.code, true)))
    const letterH = o.letters ? 0.62 * 0.72 + 0.3 : 0
    const bandH = letterH + maxLen * dk
    const gap = 0.7
    const totalH = words.length * bandH + (words.length - 1) * gap
    const p = Math.min(L.w / cols, L.h / totalH, L.w / 3)
    const d = p * dk
    let y = L.y + (L.h - totalH * p) / 2
    for (const w of words) {
      const left = L.x + (L.w - w.length * p) / 2
      w.forEach((g, i) => {
        const cx = left + (i + 0.5) * p
        letter(g, cx, y + 0.62 * 0.72 * p, p * 0.62)
        ctx.save(); ctx.translate(cx, y + letterH * p); ctx.rotate(Math.PI / 2)
        drawMarks(ctx, g, d, Math.PI / 2, o)
        ctx.restore()
      })
      y += (bandH + gap) * p
    }
  } else if (words.length && o.layout === 'rows') {
    // one character per row: the letter, then its code to the right
    const glyphs = words.flat()
    const maxLen = Math.max(1, ...glyphs.map((g) => marksLen(g, o.code, false)))
    const rowsN = glyphs.length + (words.length - 1) * 0.5
    const dr = o.code === 'braille' ? 0.2 : o.code === 'binary' ? 0.4 : 0.32
    const letterW = o.letters ? 1.25 : 0
    const widthU = letterW + maxLen * dr
    const r = Math.min(L.h / rowsN, L.w / widthU, L.h / 4)
    const d = r * dr
    const blockW = widthU * r
    const x0 = L.x + (L.w - blockW) / 2
    let y = L.y + (L.h - rowsN * r) / 2
    words.forEach((w, wi) => {
      if (wi) y += r * 0.5
      for (const g of w) {
        const mid = y + r / 2
        letter(g, x0, mid + r * 0.27, r * 0.72, 'left')
        ctx.save(); ctx.translate(x0 + letterW * r, mid)
        drawMarks(ctx, g, d, 0, o)
        ctx.restore()
        y += r
      }
    })
  } else if (words.length) {
    // around a circle, each code reaching outward from its letter, starting at the top
    const slots: (Glyph | null)[] = words.flatMap((w, i) => (i ? [null, ...w] : w))
    const n = slots.length
    const R = Math.min(L.w, L.h) / 2
    const step = (Math.PI * 2) / Math.max(n, 3)
    const maxLen = Math.max(1, ...slots.map((g) => (g ? marksLen(g, o.code, true) : 0)))
    const r0 = R * (o.letters ? 0.4 : 0.3)
    const thick = marksThick(o.code, true)
    const d = Math.min((R * 0.97 - r0) / maxLen, (r0 * step * 0.72) / thick, R * 0.06)
    const fsize = Math.min(r0 * step * 0.9, R * 0.13)
    slots.forEach((g, i) => {
      if (!g) return
      const a = -Math.PI / 2 + i * step
      ctx.save(); ctx.translate(L.cx + Math.cos(a) * r0, L.cy + Math.sin(a) * r0); ctx.rotate(a)
      drawMarks(ctx, g, d, a, o)
      ctx.restore()
      const lr = r0 - fsize * 0.75
      letter(g, L.cx + Math.cos(a) * lr, L.cy + Math.sin(a) * lr + fsize * 0.35, fsize)
    })
  }
  finishPoster(ctx, L, o, watermark)
}

export function Studio() {
  const t = useT(STR)
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    name: 'Nico', code: 'morse' as Code,
    titleText: null as string | null, subtitle: '', lineText: '', showCode: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'minimal', font: 'montserrat', colors: {} as Partial<ArtPalette>,
    arrange: 'columns' as Layout, letters: true, twoTone: true, morseStyle: 'round' as 'round' | 'bar', bitStyle: 'squares' as 'squares' | 'dots' | 'digits', empty: true,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const words = useMemo(() => encode(config.name, config.code), [config.name, config.code])
  const missing = useMemo(() => [...new Set(words.flat().filter((g) => !g.marks).map((g) => g.char))], [words])
  const codeName = { morse: t.morse, braille: t.braille, binary: t.binary }[config.code]
  const line = useMemo(() => (config.code === 'braille' ? '' : codeLine(words, config.code)), [words, config.code])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.minimal

  const options = useMemo((): CodeOptions => ({
    words, code: config.code,
    layout: config.arrange, letters: config.letters, twoTone: config.twoTone, morseStyle: config.morseStyle, bitStyle: config.bitStyle, empty: config.empty,
    palette: { ...theme.palette, ...config.colors }, font: config.font, poster: config.layout === 'poster', frame: config.frame,
    title: config.titleText ?? config.name.trim(), subtitle: config.subtitle, lines: [config.lineText, config.showCode ? line : ''],
  }), [words, config, theme, line])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderCode(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderCode(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'name', label: t.steps.name, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.nameTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.nameLead}</p>
          </div>
          <Field label={t.name}><input value={config.name} onChange={(e) => set('name', e.target.value)} placeholder={t.namePh} maxLength={30} className="field font-display text-lg" /></Field>
          <Field label={t.code}><Segmented value={config.code} onChange={(v) => set('code', v)} options={[['morse', t.morse], ['braille', t.braille], ['binary', t.binary]]} /></Field>
          {missing.length > 0 && <p className="-mt-2 text-xs text-rose-700">{t.missing(codeName)}{missing.join(' ')}</p>}
          {line && <p className="break-all font-mono text-xs text-muted">{line}</p>}
        </Section>
      ),
    },
    {
      id: 'text', label: t.steps.text, content: (
        <TextStep config={config} setConfig={setConfig} lead={t.textLead} autoTitle={config.name.trim()} subtitlePh={t.subtitlePh}>
          <Field label={t.line}><input value={config.lineText} onChange={(e) => set('lineText', e.target.value)} placeholder={t.linePh} maxLength={80} className="field" /></Field>
          {config.code !== 'braille' && <Switch checked={config.showCode} onChange={(v) => set('showCode', v)}>{t.showCode}</Switch>}
        </TextStep>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'text']} />,
    },
    {
      id: 'marks', label: t.steps.marks, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.marksTitle}</h2>
          <Field label={t.layout}><Segmented value={config.arrange} onChange={(v) => set('arrange', v)} options={[['columns', t.columns], ['rows', t.rows], ['circle', t.circle]]} /></Field>
          {config.code === 'morse' && <Field label={t.morseStyle}><Segmented value={config.morseStyle} onChange={(v) => set('morseStyle', v)} options={[['round', t.round], ['bar', t.bar]]} /></Field>}
          {config.code === 'binary' && <Field label={t.bitStyle}><Segmented value={config.bitStyle} onChange={(v) => set('bitStyle', v)} options={[['squares', t.squares], ['dots', t.dots], ['digits', t.digits]]} /></Field>}
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.letters} onChange={(v) => set('letters', v)}>{t.letters}</Switch>
            <Switch checked={config.twoTone} onChange={(v) => set('twoTone', v)}>{t.twoTone}</Switch>
            {config.code === 'braille' && <Switch checked={config.empty} onChange={(v) => set('empty', v)}>{t.empty}</Switch>}
          </div>
        </Section>
      ),
    },
  ]

  const count = words.flat().filter((g) => !g.sign).length
  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={words.length ? draw : null} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['name', 'titleText', 'subtitle', 'lineText']}
      fileName={`${config.code}-${slug(config.name, 'name')}`} pdfTitle={config.name || codeName}
      footer={t.footer(count, codeName)} />
  )
}
