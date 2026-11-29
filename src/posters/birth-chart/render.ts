import { FONTS, drawTextBlock, drawWatermark, rgba, type Palette } from '../star-map/render'
import { begin } from '../personal/art'
import { skyLayout } from '../sky/layout'
import { BODY_GLYPH, BODY_NAME, SIGN_GLYPH, SIGN_NAME, type Chart } from './chart'

export interface ChartOptions {
  chart: Chart
  labels: 'symbols' | 'names'
  houses: boolean
  aspects: boolean
  degrees: boolean
  layout: 'poster' | 'art'
  frame: boolean
  palette: Palette
  font: string
  lang: 'en' | 'nl'
  title: string
  subtitle: string
  lines: string[]
}

const RAD = Math.PI / 180
/** Text-style (not emoji) glyphs: variation selector 15 and fonts that carry the astrological symbols. */
const VS15 = '︎'
const SYMBOL_FONT = '"Apple Symbols", "Segoe UI Symbol", "Noto Sans Symbols", "Noto Sans Symbols 2", "DejaVu Sans", serif'

/** Spread markers so none sit closer than `min` degrees, keeping each as near its true place as possible. */
function spread(lons: number[], min: number): number[] {
  const n = lons.length
  const order = lons.map((l, i) => [l, i] as const).sort((a, b) => a[0] - b[0])
  const pos = order.map(([l]) => l)
  for (let iter = 0; iter < 200; iter++) {
    let moved = false
    for (let k = 0; k < n; k++) {
      const a = k, b = (k + 1) % n
      let gap = pos[b] - pos[a]
      if (b === 0) gap += 360
      if (n > 1 && gap < min) {
        const push = (min - gap) / 2 + 0.01
        pos[a] -= push; pos[b] += push
        moved = true
      }
    }
    if (!moved) break
  }
  const out = new Array<number>(n)
  order.forEach(([, i], k) => { out[i] = pos[k] })
  return out
}

export function renderChart(canvas: HTMLCanvasElement, width: number, height: number, o: ChartOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = FONTS[o.font] ?? FONTS.playfair
  const L = skyLayout(W, H, o.layout === 'poster')
  const R = Math.min(L.w, L.h) / 2 / 1.16
  const cx = L.cx, cy = L.cy
  const u = R / 500
  const { chart } = o
  // the ascendant on the left; without a birth time, 0° Aries there
  const ref = chart.asc ?? 0
  const ang = (lon: number) => Math.PI - (lon - ref) * RAD
  const at = (lon: number, r: number): [number, number] => [cx + r * Math.cos(ang(lon)), cy + r * Math.sin(ang(lon))]
  const circle = (r: number) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke() }
  const line = (lon: number, r0: number, r1: number) => { const [a, b] = at(lon, r0), [c, d] = at(lon, r1); ctx.moveTo(a, b); ctx.lineTo(c, d) }

  const rOut = R, rSign = R * 0.83, rTick = R * 0.8, rPlanet = R * 0.68, rIn = R * 0.52

  if (pal.sky.toLowerCase() !== pal.bg.toLowerCase()) {
    ctx.fillStyle = pal.sky
    ctx.beginPath(); ctx.arc(cx, cy, rOut * 1.06, 0, Math.PI * 2); ctx.fill()
  }

  // ---- rings
  ctx.strokeStyle = rgba(pal.line, 0.85)
  ctx.lineWidth = Math.max(1, u * 2.2)
  circle(rOut)
  ctx.lineWidth = Math.max(1, u * 1.4)
  circle(rSign); circle(rIn)
  ctx.strokeStyle = rgba(pal.line, 0.35)
  circle(rOut * 1.025)

  // ---- signs: dividers and glyphs or names
  ctx.strokeStyle = rgba(pal.line, 0.7)
  ctx.lineWidth = Math.max(1, u * 1.4)
  ctx.beginPath()
  for (let i = 0; i < 12; i++) line(i * 30, rSign, rOut)
  ctx.stroke()
  ctx.fillStyle = pal.label
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const mid = i * 30 + 15
    const [x, y] = at(mid, (rSign + rOut) / 2)
    if (o.labels === 'symbols') {
      ctx.font = `${u * 46}px ${SYMBOL_FONT}`
      ctx.fillText(SIGN_GLYPH[i] + VS15, x, y)
    } else {
      // names follow the ring, upright on both halves
      const name = SIGN_NAME[o.lang][i].toUpperCase()
      const size = Math.min(u * 22, (rOut - rSign) * 0.36)
      ctx.font = `600 ${size}px ${font.body}`
      const a = ang(mid)
      const bottom = Math.sin(a) > 0
      const chars = [...name]
      const spacing = size * 0.18
      const widths = chars.map((c) => ctx.measureText(c).width)
      const total = widths.reduce((s, w) => s + w, 0) + spacing * (chars.length - 1)
      const rr = (rSign + rOut) / 2
      let s = -total / 2
      for (let k = 0; k < chars.length; k++) {
        const off = (s + widths[k] / 2) / rr
        const ca = bottom ? a - off : a + off
        ctx.save()
        ctx.translate(cx + rr * Math.cos(ca), cy + rr * Math.sin(ca))
        ctx.rotate(bottom ? ca - Math.PI / 2 : ca + Math.PI / 2)
        ctx.fillText(chars[k], 0, 0)
        ctx.restore()
        s += widths[k] + spacing
      }
    }
  }

  // ---- degree ticks inside the sign ring
  ctx.strokeStyle = rgba(pal.grid, 0.6)
  ctx.lineWidth = Math.max(1, u * 1)
  ctx.beginPath()
  for (let d = 0; d < 360; d++) line(d, rSign, rSign - (d % 10 === 0 ? rSign - rTick : d % 5 === 0 ? (rSign - rTick) * 0.6 : (rSign - rTick) * 0.3))
  ctx.stroke()

  // ---- houses (equal, from the ascendant) and the angles
  if (o.houses && chart.asc !== null) {
    ctx.strokeStyle = rgba(pal.grid, 0.45)
    ctx.lineWidth = Math.max(1, u * 1)
    ctx.beginPath()
    for (let h = 1; h < 12; h++) if (h !== 6) line(chart.asc + h * 30, rIn, rTick)
    ctx.stroke()
    ctx.fillStyle = rgba(pal.label, 0.7)
    ctx.font = `400 ${u * 20}px ${font.body}`
    for (let h = 0; h < 12; h++) { const [x, y] = at(chart.asc + h * 30 + 15, rIn + u * 22); ctx.fillText(String(h + 1), x, y) }
  }
  if (chart.asc !== null) {
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = Math.max(1, u * 2.4)
    ctx.beginPath()
    line(chart.asc, rIn, rOut * 1.08); line(chart.asc + 180, rIn, rOut * 1.08)
    if (chart.mc !== null) { line(chart.mc, rIn, rOut * 1.08); line(chart.mc + 180, rIn, rOut * 1.08) }
    ctx.stroke()
    ctx.fillStyle = pal.ring
    ctx.font = `600 ${u * 17}px ${font.body}`
    const tag = (lon: number, text: string) => { const [x, y] = at(lon, rOut * 1.13); ctx.fillText(text, x, y) }
    tag(chart.asc, 'ASC'); tag(chart.asc + 180, 'DSC')
    if (chart.mc !== null) { tag(chart.mc, 'MC'); tag(chart.mc + 180, 'IC') }
  }

  // ---- aspects inside the inner circle
  const placed = new Map(chart.bodies.map((b) => [b.name, b.lon]))
  if (o.aspects) {
    for (const a of chart.aspects) {
      if (a.kind === 'conjunction') continue
      const hard = a.kind === 'square' || a.kind === 'opposition'
      ctx.strokeStyle = rgba(hard ? pal.ring : pal.milky, 0.25 + 0.5 * (1 - a.orb / 8))
      ctx.lineWidth = Math.max(1, u * (hard ? 1.6 : 1.3))
      ctx.setLineDash(a.kind === 'sextile' ? [u * 6, u * 5] : [])
      const [x0, y0] = at(placed.get(a.a)!, rIn), [x1, y1] = at(placed.get(a.b)!, rIn)
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
    }
    ctx.setLineDash([])
  }

  // ---- bodies: a tick at the true place, the glyph nudged apart from its neighbours
  const shown = spread(chart.bodies.map((b) => b.lon), o.labels === 'symbols' ? 8 : 9)
  chart.bodies.forEach((b, i) => {
    ctx.strokeStyle = pal.star
    ctx.lineWidth = Math.max(1, u * 1.6)
    ctx.beginPath(); line(b.lon, rTick, rTick - u * 14); line(b.lon, rIn, rIn + u * 8); ctx.stroke()
    ctx.strokeStyle = rgba(pal.star, 0.35)
    ctx.lineWidth = Math.max(1, u)
    ctx.beginPath()
    const [a0, a1] = at(b.lon, rTick - u * 14), [b0, b1] = at(shown[i], rPlanet + u * 26)
    ctx.moveTo(a0, a1); ctx.lineTo(b0, b1); ctx.stroke()
    const [x, y] = at(shown[i], rPlanet)
    ctx.fillStyle = pal.star
    if (o.labels === 'symbols') {
      ctx.font = `${u * 40}px ${SYMBOL_FONT}`
      ctx.fillText(BODY_GLYPH[b.name] + VS15, x, y)
    } else {
      ctx.font = `600 ${u * 16}px ${font.body}`
      ctx.fillText(BODY_NAME[b.name][o.lang].toUpperCase(), x, y)
    }
    if (o.degrees || b.retrograde) {
      const [dx, dy] = at(shown[i], rPlanet - u * 34)
      ctx.fillStyle = rgba(pal.label, 0.85)
      ctx.font = `400 ${u * 14}px ${font.body}`
      const deg = `${Math.floor(((b.lon % 30) + 30) % 30)}°`
      ctx.fillText(`${o.degrees ? deg : ''}${b.retrograde ? ' ℞' : ''}`.trim(), dx, dy)
    }
  })

  if (o.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = L.margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }
  ctx.textBaseline = 'alphabetic'
  if (o.layout === 'poster') drawTextBlock(ctx, { W, H, margin: L.margin, textH: L.textH, unit: Math.min(W - 2 * L.margin, H) / 1000 }, font, pal, o.title, o.subtitle, o.lines)
  if (watermark) drawWatermark(ctx, W, H, watermark, font.body)
}
