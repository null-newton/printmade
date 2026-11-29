import { useCallback, useMemo } from 'react'
import { useCloudConfig } from '../../hooks/useCloudConfig'
import { useLang, useT } from '../../i18n/LanguageContext'
import { AutoText, Field, Section, Segmented, Switch } from '../../components/controls'
import { PlaceSearch } from '../../components/PlaceSearch'
import { drawWatermark, fitFont, rgba, spacedText } from '../star-map/render'
import { allTimeZones, dms } from '../star-map/time'
import { PosterStudio, type Preset } from '../shared/PosterStudio'
import { usePosterFonts } from '../shared/fonts'
import { ART_THEMES, begin, fontOf, slug, type ArtPalette } from '../personal/art'
import { StyleStep } from '../personal/ui'

const APP_ID = 'coordinates'

const STR = {
  en: {
    steps: { place: 'Place', text: 'Words', style: 'Style', type: 'Type' },
    loading: 'Taking a bearing…',
    placeTitle: 'Your place', placeLead: 'Where you met, said yes, were born or came home. Search for it, paste a map link, or type the coordinates.',
    date: 'Date', showDate: 'Show the date',
    textTitle: 'The words', textLead: 'Name and second line follow the place until you change them. An emptied field is left off the design.',
    name: 'Place name', second: 'Second line', dedication: 'Dedication', dedicationPh: 'Where it all began',
    layoutTitle: 'The type', layout: 'Layout', stack: 'Stacked', center: 'Centred', overlay: 'Background',
    format: 'Coordinates as', decimal: 'Decimal', frame: 'Fine border around the design', marker: 'Small target mark',
    footer: (s: string) => s,
  },
  nl: {
    steps: { place: 'Plaats', text: 'Woorden', style: 'Stijl', type: 'Letters' },
    loading: 'Peilen…',
    placeTitle: 'Jouw plek', placeLead: 'Waar jullie elkaar ontmoetten, ja zeiden, geboren werden of thuiskwamen. Zoek ze, plak een kaartlink of typ de coördinaten.',
    date: 'Datum', showDate: 'Datum tonen',
    textTitle: 'De woorden', textLead: 'Naam en tweede regel volgen de plek tot je ze aanpast. Een leeggemaakt veld komt niet in het ontwerp.',
    name: 'Plaatsnaam', second: 'Tweede regel', dedication: 'Opdracht', dedicationPh: 'Waar het allemaal begon',
    layoutTitle: 'De letters', layout: 'Opmaak', stack: 'Gestapeld', center: 'Gecentreerd', overlay: 'Achtergrond',
    format: 'Coördinaten als', decimal: 'Decimaal', frame: 'Fijne rand rond het ontwerp', marker: 'Klein richtpunt',
    footer: (s: string) => s,
  },
}

type Layout = 'stack' | 'center' | 'overlay'

interface CoordOptions {
  lat: string; lon: string; name: string; second: string; date: string; dedication: string
  layout: Layout; marker: boolean; frame: boolean
  palette: ArtPalette; font: string
}

function coordText(v: number, pos: string, neg: string, format: 'decimal' | 'dms') {
  return format === 'dms' ? dms(v, pos, neg).replace(/″/, '″ ') : `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`
}

function renderCoordinates(canvas: HTMLCanvasElement, width: number, height: number, o: CoordOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = fontOf(o.font)
  const m = Math.min(W, H) * 0.085
  const u = Math.min(W, H) / 1000
  const maxW = W - 2 * m
  const big = (text: string, size: number, w = maxW) => fitFont(ctx, text, font.title, font.titleWeight, size, w, -0.02)
  const caps = (text: string, y: number, size: number, color: string, spacing = 0.28, x = W / 2) => {
    if (!text.trim()) return
    const t = text.toUpperCase()
    const s = fitFont(ctx, t, font.body, 600, size, maxW, spacing)
    ctx.font = `600 ${s}px ${font.body}`
    ctx.fillStyle = color
    spacedText(ctx, t, x, y, s * spacing)
  }
  const target = (x: number, y: number, r: number) => {
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = Math.max(1, r * 0.12)
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + dx * r * 0.45, y + dy * r * 0.45); ctx.lineTo(x + dx * r * 1.6, y + dy * r * 1.6) }
    ctx.stroke()
    ctx.fillStyle = pal.accent
    ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, Math.PI * 2); ctx.fill()
  }
  ctx.textBaseline = 'alphabetic'

  if (o.layout === 'stack') {
    // big latitude over longitude, left aligned, with a top and a bottom line of details
    const size = Math.min(big(o.lat, H * 0.2), big(o.lon, H * 0.2))
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.fillStyle = pal.ink
    ctx.textAlign = 'left'
    const mid = H * 0.5
    ctx.fillText(o.lat, m - size * 0.02, mid - size * 0.08)
    ctx.fillText(o.lon, m - size * 0.02, mid + size * 0.92)
    ctx.textAlign = 'left'
    const small = u * 24
    ctx.font = `600 ${small}px ${font.body}`
    const top = m + small
    const left = (o.name || '').toUpperCase()
    ctx.fillStyle = pal.text
    ctx.fillText(left, m, top)
    ctx.textAlign = 'right'
    ctx.fillStyle = rgba(pal.text, 0.7)
    ctx.fillText(o.date.toUpperCase(), W - m, top)
    ctx.strokeStyle = rgba(pal.text, 0.6)
    ctx.lineWidth = Math.max(1, u * 1.5)
    ctx.beginPath(); ctx.moveTo(m, top + small * 0.9); ctx.lineTo(W - m, top + small * 0.9); ctx.stroke()
    const bottom = H - m
    ctx.beginPath(); ctx.moveTo(m, bottom - small * 1.9); ctx.lineTo(W - m, bottom - small * 1.9); ctx.stroke()
    ctx.textAlign = 'left'
    ctx.font = `400 ${small}px ${font.body}`
    ctx.fillStyle = rgba(pal.text, 0.8)
    ctx.fillText(o.second.toUpperCase(), m, bottom)
    ctx.textAlign = 'right'
    ctx.fillText(o.dedication, W - m, bottom)
    if (o.marker) target(W - m - u * 30, mid - size * 1.05 - u * 10, u * 22)
  } else if (o.layout === 'center') {
    const cx = W / 2
    let y = H * 0.3
    if (o.name.trim()) {
      const t = font.upper ? o.name.toUpperCase() : o.name
      const s = fitFont(ctx, t, font.title, font.titleWeight, u * 150, maxW, font.upper ? 0.06 : 0)
      ctx.font = `${font.titleWeight} ${s}px ${font.title}`
      ctx.fillStyle = pal.text
      spacedText(ctx, t, cx, y, font.upper ? s * 0.06 : 0)
    }
    caps(o.second, y + u * 70, u * 26, rgba(pal.text, 0.75))
    y = H * 0.5
    if (o.marker) target(cx, y - u * 40, u * 26)
    else { ctx.strokeStyle = rgba(pal.text, 0.5); ctx.lineWidth = Math.max(1, u * 1.5); ctx.beginPath(); ctx.moveTo(cx - u * 60, y - u * 40); ctx.lineTo(cx + u * 60, y - u * 40); ctx.stroke() }
    const size = Math.min(big(o.lat, u * 120, maxW * 0.9), big(o.lon, u * 120, maxW * 0.9))
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.fillStyle = pal.ink
    ctx.textAlign = 'center'
    ctx.fillText(o.lat, cx, y + size * 1.0)
    ctx.fillText(o.lon, cx, y + size * 2.15)
    caps(o.date, H - m - u * 60, u * 26, rgba(pal.text, 0.8))
    if (o.dedication.trim()) {
      ctx.font = `400 ${u * 26}px ${font.body}`
      ctx.fillStyle = rgba(pal.text, 0.75)
      ctx.textAlign = 'center'
      ctx.fillText(o.dedication, cx, H - m - u * 10)
    }
  } else {
    // background: huge outlined digits filling the sheet, the words solid on top
    const size = Math.min(big(o.lat, H * 0.4, W * 1.02), big(o.lon, H * 0.4, W * 1.02))
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.textAlign = 'center'
    ctx.strokeStyle = rgba(pal.ink, 0.35)
    ctx.lineWidth = Math.max(1, size * 0.006)
    ctx.strokeText(o.lat, W / 2, H * 0.46)
    ctx.strokeText(o.lon, W / 2, H * 0.46 + size * 0.95)
    const cy = H * 0.5
    ctx.fillStyle = pal.bg
    const boxH = u * 330
    ctx.fillRect(m, cy - boxH / 2, W - 2 * m, boxH)
    ctx.strokeStyle = pal.ink
    ctx.lineWidth = Math.max(1, u * 2)
    ctx.strokeRect(m, cy - boxH / 2, W - 2 * m, boxH)
    if (o.name.trim()) {
      const t = font.upper ? o.name.toUpperCase() : o.name
      const s = fitFont(ctx, t, font.title, font.titleWeight, u * 110, maxW * 0.9, font.upper ? 0.06 : 0)
      ctx.font = `${font.titleWeight} ${s}px ${font.title}`
      ctx.fillStyle = pal.text
      spacedText(ctx, t, W / 2, cy - u * 20, font.upper ? s * 0.06 : 0)
    }
    caps(`${o.lat}   ${o.lon}`, cy + u * 50, u * 24, pal.accent, 0.2)
    caps([o.second, o.date].filter((s) => s.trim()).join('  ·  '), cy + u * 110, u * 22, rgba(pal.text, 0.75), 0.24)
    if (o.dedication.trim()) {
      ctx.font = `400 ${u * 26}px ${font.body}`
      ctx.fillStyle = rgba(pal.text, 0.8)
      ctx.textAlign = 'center'
      ctx.fillText(o.dedication, W / 2, H - m)
    }
    if (o.marker) target(W / 2, cy - boxH / 2, u * 20)
  }

  if (o.frame) {
    ctx.strokeStyle = rgba(pal.text, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = m * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }
  if (watermark) drawWatermark(ctx, W, H, watermark, font.body)
}

export function Studio() {
  const t = useT(STR)
  const { lang, locale } = useLang()
  const zones = useMemo(() => allTimeZones(), [])
  const fontsReady = usePosterFonts()
  const { config, setConfig, loading, saving, error } = useCloudConfig(APP_ID, {
    place: 'Ghent, Belgium', lat: 51.0543, lon: 3.7174, tz: 'Europe/Brussels',
    date: '2016-06-18', showDate: true,
    nameText: null as string | null, secondText: null as string | null, dedication: '',
    layout: 'stack' as Layout, format: 'decimal' as 'decimal' | 'dms', marker: true, frame: false,
    theme: 'paper', font: 'cormorant', colors: {} as Partial<ArtPalette>,
    paper: 'a3', dpi: 300, presets: [] as Preset[],
  })
  const set = <K extends keyof typeof config>(key: K, value: (typeof config)[K]) => setConfig((c) => ({ ...c, [key]: value }))

  const [city, rest] = useMemo(() => { const [a, ...b] = config.place.split(',').map((s) => s.trim()); return [a ?? '', b.join(', ')] as const }, [config.place])
  const theme = ART_THEMES[config.theme] ?? ART_THEMES.paper
  const dateText = useMemo(() => {
    const [y, mo, d] = config.date.split('-').map(Number)
    return y && mo && d ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(Date.UTC(y, mo - 1, d)) : ''
  }, [config.date, locale])
  const [N, S, E, Wst] = lang === 'nl' ? ['N', 'Z', 'O', 'W'] : ['N', 'S', 'E', 'W']
  const lat = coordText(config.lat, N, S, config.format), lon = coordText(config.lon, E, Wst, config.format)

  const options = useMemo((): CoordOptions => ({
    lat, lon, name: config.nameText ?? city, second: config.secondText ?? rest,
    date: config.showDate ? dateText : '', dedication: config.dedication,
    layout: config.layout, marker: config.marker, frame: config.frame,
    palette: { ...theme.palette, ...config.colors }, font: config.font,
  }), [lat, lon, config, city, rest, dateText, theme])

  const draw = useCallback((c: HTMLCanvasElement, w: number, h: number, wm?: string) => { void fontsReady; renderCoordinates(c, w, h, options, wm) }, [options, fontsReady])
  const drawThumb = useCallback((id: string, c: HTMLCanvasElement, w: number, h: number) => {
    const th = ART_THEMES[id]
    renderCoordinates(c, w, h, { ...options, palette: th.palette, font: th.font })
  }, [options])

  const steps = [
    {
      id: 'place', label: t.steps.place, content: (
        <Section>
          <div>
            <h2 className="font-display text-3xl leading-none">{t.placeTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.placeLead}</p>
          </div>
          <PlaceSearch value={config} zones={zones} onPick={(p) => setConfig((c) => ({ ...c, ...p }))} />
          <p className="-mt-2 text-xs tabular-nums text-muted">{lat} · {lon}</p>
          <Field label={t.date}><input type="date" value={config.date} onChange={(e) => e.target.value && set('date', e.target.value)} className="field" /></Field>
          <Switch checked={config.showDate} onChange={(v) => set('showDate', v)}>{t.showDate}</Switch>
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
          <Field label={t.name}><AutoText value={config.nameText} auto={city} onChange={(v) => set('nameText', v)} maxLength={50} className="field font-display text-lg" /></Field>
          <Field label={t.second}><AutoText value={config.secondText} auto={rest} onChange={(v) => set('secondText', v)} /></Field>
          <Field label={t.dedication}><input value={config.dedication} onChange={(e) => set('dedication', e.target.value)} placeholder={t.dedicationPh} maxLength={80} className="field" /></Field>
        </Section>
      ),
    },
    {
      id: 'style', label: t.steps.style,
      content: <StyleStep config={config} setConfig={setConfig} palette={options.palette} drawThumb={drawThumb} colorKeys={['bg', 'ink', 'accent', 'text']} />,
    },
    {
      id: 'type', label: t.steps.type, content: (
        <Section>
          <h2 className="font-display text-3xl leading-none">{t.layoutTitle}</h2>
          <Field label={t.layout}><Segmented value={config.layout} onChange={(v) => set('layout', v)} options={[['stack', t.stack], ['center', t.center], ['overlay', t.overlay]]} /></Field>
          <Field label={t.format}><Segmented value={config.format} onChange={(v) => set('format', v)} options={[['decimal', t.decimal], ['dms', '° ′ ″']]} /></Field>
          <div className="divide-y divide-line rounded-xl border border-line bg-white px-4">
            <Switch checked={config.marker} onChange={(v) => set('marker', v)}>{t.marker}</Switch>
            <Switch checked={config.frame} onChange={(v) => set('frame', v)}>{t.frame}</Switch>
          </div>
        </Section>
      ),
    },
  ]

  return (
    <PosterStudio appId={APP_ID} config={config} setConfig={setConfig} loading={loading} saving={saving} error={error}
      steps={steps} draw={draw} loadingText={t.loading} background={options.palette.bg}
      momentKeys={['place', 'lat', 'lon', 'tz', 'date', 'showDate', 'nameText', 'secondText', 'dedication']}
      fileName={`coordinates-${slug(options.name, 'place')}`} pdfTitle={options.name || 'Coordinates'}
      footer={t.footer(`${lat} · ${lon}`)} />
  )
}
