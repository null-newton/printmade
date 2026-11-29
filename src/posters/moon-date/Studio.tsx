import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { FONTS, THEMES, drawTextBlock, drawWatermark, rgba, type Palette } from '../star-map/render'
import { allTimeZones, dms, zonedToUtc } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { begin, slug } from '../personal/art'
import { SkyStyleStep } from '../sky/ui'
import { formatDate, skyLayout, skyPalette } from '../sky/layout'
import { drawRealMoon, hexRgb, lum } from './surface'
import { drawMoonDisc, moonAt, moonPhaseName, paToCanvas, type MoonAt } from './moon'

const APP_ID = 'moon-date'
const DAY = 86400000

const STR = {
  en: {
    steps: { moment: 'Moment', text: 'Words', style: 'Style', moon: 'Moon' },
    loading: 'Waiting for moonrise…',
    momentTitle: 'Your date', momentLead: 'The night you met, a birth, a wedding: the moon is drawn in its exact phase for that moment, as seen from your place.',
    date: 'Date', time: 'Time', zone: 'Time zone',
    textTitle: 'The words', textLead: 'Title and lines follow the moment until you change them. An emptied field is left off the design.',
    title: 'Title', titleAuto: 'The moon on our day', subtitle: 'Dedication', subtitlePh: 'Emma & Noah', placeLabel: 'Place name',
    showDate: 'Date', showPhase: 'Phase and light', showPlace: 'Place', showCoords: 'Coordinates',
    moonTitle: 'The moon', orientation: 'Orientation', upright: 'Classic', sky: 'As in the sky',
    orientationNote: 'Classic keeps the lit side straight left or right. As in the sky tilts it the way it hung above your place at that time.',
    detail: 'Realistic surface', strip: 'The month around it', layout: 'Layout', poster: 'With text', artOnly: 'Moon only', frame: 'Fine border around the design',
    lit: (p: number) => `${p}% lit`, age: (d: number) => `day ${d} of the lunar cycle`,
    below: 'below the horizon at that time',
    footer: (phase: string, p: number) => `${phase} · ${p}%`,
  },
  nl: {
    steps: { moment: 'Moment', text: 'Woorden', style: 'Stijl', moon: 'Maan' },
    loading: 'Wachten op maanopkomst…',
    momentTitle: 'Jouw datum', momentLead: 'De avond dat jullie elkaar ontmoetten, een geboorte, een huwelijk: de maan wordt getekend in haar exacte fase op dat moment, gezien vanaf jouw plek.',
    date: 'Datum', time: 'Tijd', zone: 'Tijdzone',
    textTitle: 'De woorden', textLead: 'Titel en regels volgen het moment tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    title: 'Titel', titleAuto: 'De maan op onze dag', subtitle: 'Opdracht', subtitlePh: 'Emma & Noah', placeLabel: 'Plaatsnaam',
    showDate: 'Datum', showPhase: 'Fase en licht', showPlace: 'Plaats', showCoords: 'Coördinaten',
    moonTitle: 'De maan', orientation: 'Stand', upright: 'Klassiek', sky: 'Zoals aan de hemel',
    orientationNote: 'Klassiek houdt de verlichte kant recht links of rechts. Zoals aan de hemel kantelt ze zoals ze op dat moment boven jouw plek hing.',
    detail: 'Realistisch oppervlak', strip: 'De maand eromheen', layout: 'Opmaak', poster: 'Met tekst', artOnly: 'Alleen de maan', frame: 'Fijne rand rond het ontwerp',
    lit: (p: number) => `${p}% verlicht`, age: (d: number) => `dag ${d} van de maancyclus`,
    below: 'onder de horizon op dat moment',
    footer: (phase: string, p: number) => `${phase} · ${p}%`,
  },
}

interface MoonPosterOptions {
  moon: MoonAt
  /** the moons for the days around the date (−14 … +14), when shown */
  strip: MoonAt[] | null
  south: boolean
  orientation: 'upright' | 'sky'
  detail: boolean
  layout: 'poster' | 'art'
  frame: boolean
  palette: Palette
  font: string
  glow: boolean
  title: string
  subtitle: string
  lines: string[]
}

function limbAndFace(m: MoonAt, o: Pick<MoonPosterOptions, 'orientation' | 'south'>): [number, number] {
  if (o.orientation === 'sky') return [paToCanvas(m.brightLimb - m.parallactic), m.parallactic * Math.PI / 180]
  const right = (m.phase < 0.5) !== o.south
  return [right ? 0 : Math.PI, o.south ? Math.PI : 0]
}

function renderMoonPoster(canvas: HTMLCanvasElement, width: number, height: number, o: MoonPosterOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = FONTS[o.font] ?? FONTS.playfair
  const L = skyLayout(W, H, o.layout === 'poster')
  let { x, y, w, h } = L
  ctx.save()
  if (pal.sky.toLowerCase() !== pal.bg.toLowerCase()) {
    ctx.fillStyle = pal.sky
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.025); ctx.fill()
    ctx.clip()
  }
  const pad = Math.min(w, h) * 0.08
  x += pad; y += pad; w -= 2 * pad; h -= 2 * pad
  const stripH = o.strip ? Math.min(h * 0.16, w * 0.13) : 0
  const r = Math.min(w, h - stripH * 1.15) / 2
  const cx = x + w / 2, cy = y + (h - stripH * 1.15) / 2
  // the lit side is always the light one: on a light theme the moon is lit in near-white
  // with an ink shadow, never the other way round
  const lightTheme = lum(hexRgb(pal.star)) < lum(hexRgb(pal.sky))
  const litColor = lightTheme ? '#fffdf8' : pal.star
  const shadowColor = lightTheme ? pal.star : pal.sky
  const draw = (m: MoonAt, mx: number, my: number, mr: number, detail: boolean, glow: boolean) => {
    const [limb, face] = limbAndFace(m, o)
    drawMoonDisc(ctx, mx, my, mr, m.illumination, limb, face, lightTheme
      ? { lit: litColor, dark: rgba(pal.star, 0.82), sea: rgba(pal.star, 0.2), outline: rgba(pal.star, 0.55), detail, glow: false }
      : { lit: pal.star, dark: rgba(pal.star, 0.07), sea: rgba(pal.sky, 0.36), outline: rgba(pal.star, 0.22), detail, glow })
  }
  if (o.detail) {
    // the photographic moon: a lit sphere with its real seas and craters
    const [limb, face] = limbAndFace(o.moon, o)
    const k = o.moon.illumination
    if (o.glow && !lightTheme && k > 0.02) {
      const g = ctx.createRadialGradient(cx, cy, r * 0.95, cx, cy, r * 1.6)
      g.addColorStop(0, rgba(pal.star, 0.16 * k)); g.addColorStop(1, rgba(pal.star, 0))
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2); ctx.fill()
    }
    drawRealMoon(ctx, cx, cy, r, k, limb, face, shadowColor, litColor)
    if (lightTheme) {
      ctx.strokeStyle = rgba(pal.star, 0.55)
      ctx.lineWidth = Math.max(1, r * 0.005)
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
    }
  } else draw(o.moon, cx, cy, r, false, o.glow)

  if (o.strip) {
    // the days around the date along a gentle arc, the date itself ringed
    const n = o.strip.length
    const sy = y + h - stripH / 2
    const step = (w + pad) / n
    const sr = Math.min(step * 0.4, stripH * 0.3)
    x -= pad / 2
    o.strip.forEach((m, i) => {
      const sx = x + step * (i + 0.5)
      const lift = Math.pow((i - (n - 1) / 2) / ((n - 1) / 2), 2) * stripH * 0.3
      draw(m, sx, sy - stripH * 0.15 + lift, sr, false, false)
      if (i === (n - 1) / 2) {
        ctx.strokeStyle = pal.ring
        ctx.lineWidth = Math.max(1, sr * 0.12)
        ctx.beginPath(); ctx.arc(sx, sy - stripH * 0.15 + lift, sr * 1.45, 0, Math.PI * 2); ctx.stroke()
      }
    })
  }

  ctx.restore()
  if (o.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = L.margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }
  if (o.layout === 'poster') drawTextBlock(ctx, { W, H, margin: L.margin, textH: L.textH, unit: Math.min(W - 2 * L.margin, H) / 1000 }, font, pal, o.title, o.subtitle, o.lines)
  if (watermark) drawWatermark(ctx, W, H, watermark, font.body)
}

export function Studio() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels',
    date: '2016-06-18', time: '22:30',
    titleText: null as string | null, subtitle: '', placeText: null as string | null,
    showDate: true, showPhase: true, showPlace: true, showCoords: false,
    orientation: 'upright' as 'upright' | 'sky', detail: true, strip: true,
    layout: 'poster' as 'poster' | 'art', frame: false,
    theme: 'midnight', font: 'playfair', colors: {} as Partial<Palette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const instant = useMemo(() => zonedToUtc(`${config.date}T${config.time}`, config.tz), [config.date, config.time, config.tz])
  const moon = useMemo(() => moonAt(instant, config.lat, config.lon), [instant, config.lat, config.lon])
  const strip = useMemo(() => config.strip ? Array.from({ length: 29 }, (_, i) => moonAt(instant + (i - 14) * DAY, config.lat, config.lon)) : null, [config.strip, instant, config.lat, config.lon])
  const city = config.place.split(',')[0]?.trim() ?? ''
  const phase = moonPhaseName(moon, lang)
  const pct = Math.round(moon.illumination * 100)
  const palette = skyPalette(config)
  const theme = THEMES[config.theme] ?? THEMES.midnight

  const lines = [
    config.showDate ? `${formatDate(config.date, locale)} · ${config.time}` : '',
    config.showPhase ? `${phase} · ${t.lit(pct)}` : '',
    [config.showPlace ? config.placeText ?? city : '', config.showCoords ? `${dms(config.lat, 'N', 'S')} ${dms(config.lon, 'E', 'W')}` : ''].filter(Boolean).join(' · '),
  ]
  const linesKey = lines.join('|'), paletteKey = JSON.stringify(palette)
  const options = useMemo((): MoonPosterOptions => ({
    moon, strip, south: config.lat < 0, orientation: config.orientation, detail: config.detail,
    layout: config.layout, frame: config.frame, palette: JSON.parse(paletteKey) as Palette, font: config.font, glow: theme.glow,
    title: config.titleText ?? t.titleAuto, subtitle: config.subtitle, lines: linesKey.split('|'),
  }), [moon, strip, config.lat, config.orientation, config.detail, config.layout, config.frame, paletteKey, config.font, theme.glow, config.titleText, t.titleAuto, config.subtitle, linesKey])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderMoonPoster(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = THEMES[id]
    renderMoonPoster(c, w, h, { ...options, palette: th.palette, font: th.font, glow: th.glow })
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
            <Field label={t.time}><input type="time" value={config.time} onChange={(e) => e.target.value && set('time', e.target.value)} className="field" /></Field>
          </div>
          <Field label={t.zone}>
            <select value={config.tz} onChange={(e) => set('tz', e.target.value)} className="field">{zones.map((z) => <option key={z} value={z}>{z}</option>)}</select>
          </Field>
          <p className="text-xs text-muted">{phase} · {t.lit(pct)} · {t.age(Math.floor(moon.age) + 1)}{moon.alt < 0 ? ` · ${t.below}` : ''}</p>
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
            <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
            <Switch checked={config.showPhase} onChange={(v) => set('showPhase', v)}>{t.showPhase}</Switch>
            <Switch checked={config.showPlace} onChange={(v) => set('showPlace', v)}>{t.showPlace}</Switch>
            <Switch checked={config.showCoords} onChange={(v) => set('showCoords', v)}>{t.showCoords}</Switch>
          </div>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <SkyStyleStep config={config} setConfig={setConfig} palette={palette} drawThumb={drawThumb} colorKeys={['bg', 'sky', 'star', 'ring', 'text']} />,
    },
    {
      id: 'moon', label: t.steps.moon, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.moonTitle}</h2>
          <Field label={t.orientation} hint={t.orientationNote}><Segmented value={config.orientation} onChange={(v) => set('orientation', v)} options={[['upright', t.upright], ['sky', t.sky]]} /></Field>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['poster', t.poster], ['art', t.artOnly]]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.detail} onChange={(v) => set('detail', v)}>{t.detail}</Switch>
            <Switch checked={config.strip} onChange={(v) => set('strip', v)}>{t.strip}</Switch>
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'date', 'time', 'titleText', 'subtitle', 'placeText', 'showDate', 'showPhase', 'showPlace', 'showCoords']}
      fileName={`moon-${slug(config.date, 'date')}`} pdfTitle={options.title || 'The moon'}
      footer={t.footer(phase, pct)} />
  )
}
