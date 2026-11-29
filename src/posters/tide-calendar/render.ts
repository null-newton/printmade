import { FONTS, drawTextBlock, drawWatermark, rgba, type Palette } from '../star-map/render'
import { begin } from '../personal/art'
import { skyLayout } from '../sky/layout'
import { drawMoon } from '../moon-calendar/render'
import type { Extreme } from './tides'

export interface TideMonth {
  /** UTC instant of local midnight starting each day, plus one for the end of the month */
  dayStarts: number[]
  /** principal moon phases this month: instant and 0 new, 1 first quarter, 2 full, 3 last quarter */
  phases: { at: number; q: number }[]
  /** month label */
  label: string
}

export interface TideOptions {
  span: 'year' | 'month'
  months: TideMonth[]
  height: (ms: number) => number
  /** largest |height| over the period, to scale the curves */
  peak: number
  /** high/low waters for the month view */
  extremes: Extreme[]
  /** local clock "HH:MM" for an instant */
  clock: (ms: number) => string
  weekdays: string[]
  /** 1–7: weekday (ISO) of each month's first day */
  firstWeekday: number[]
  showTimes: boolean
  south: boolean
  layout: 'poster' | 'art'
  frame: boolean
  palette: Palette
  font: string
  title: string
  subtitle: string
  lines: string[]
}

const DAY = 86400000

export function renderTides(canvas: HTMLCanvasElement, width: number, height: number, o: TideOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = FONTS[o.font] ?? FONTS.playfair
  const L = skyLayout(W, H, o.layout === 'poster')
  let { x, y, w, h } = L
  if (pal.sky.toLowerCase() !== pal.bg.toLowerCase()) {
    ctx.fillStyle = pal.sky
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.02); ctx.fill()
    const pad = Math.min(w, h) * 0.05
    x += pad; y += pad; w -= 2 * pad; h -= 2 * pad
  }
  const u = Math.min(w, h) / 1000
  const body = (size: number, weight = 400) => `${weight} ${size}px ${font.body}`

  /** a tide curve between two instants in the box, filled down to the box bottom */
  const curve = (from: number, to: number, bx: number, by: number, bh: number, pxPerMs: number, samples: number) => {
    const mid = by + bh / 2, amp = (bh / 2) * 0.92 / (o.peak || 1)
    const pts: [number, number][] = []
    for (let i = 0; i <= samples; i++) {
      const t = from + ((to - from) * i) / samples
      pts.push([bx + (t - from) * pxPerMs, mid - o.height(t) * amp])
    }
    ctx.beginPath()
    ctx.moveTo(pts[0][0], by + bh)
    for (const [px, py] of pts) ctx.lineTo(px, py)
    ctx.lineTo(pts[pts.length - 1][0], by + bh)
    ctx.closePath()
    ctx.fillStyle = rgba(pal.milky, 0.13)
    ctx.fill()
    ctx.beginPath()
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    ctx.strokeStyle = pal.star
    ctx.lineWidth = Math.max(1, u * 1.6)
    ctx.stroke()
  }

  /** a principal phase: full a solid disc, new an open ring, quarters half lit */
  const phaseMark = (px: number, py: number, r: number, q: number) => {
    if (q === 0) {
      ctx.strokeStyle = pal.star
      ctx.lineWidth = Math.max(1, r * 0.22)
      ctx.beginPath(); ctx.arc(px, py, r * 0.9, 0, Math.PI * 2); ctx.stroke()
    } else drawMoon(ctx, px, py, r, q / 4, q === 2 ? 1 : 0.5, pal.star, o.south)
  }

  if (o.span === 'year') {
    // a row per month, all on the same day scale so the days line up down the sheet
    const labelW = w * 0.075
    const bx = x + labelW, bw = w - labelW
    const headH = u * 34
    const rh = (h - headH) / 12
    const pxPerMs = bw / (31 * DAY)
    ctx.fillStyle = rgba(pal.label, 0.75)
    ctx.font = body(u * 15)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let d = 1; d <= 31; d++) if (d === 1 || d % 5 === 0) ctx.fillText(String(d), bx + (d - 0.5) * DAY * pxPerMs, y + headH / 2)
    o.months.forEach((m, i) => {
      const ry = y + headH + i * rh
      const from = m.dayStarts[0], to = m.dayStarts[m.dayStarts.length - 1]
      ctx.fillStyle = pal.label
      ctx.font = body(u * 19, 600)
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(m.label, x, ry + rh * 0.55)
      // faint day grid
      ctx.strokeStyle = rgba(pal.grid, 0.18)
      ctx.lineWidth = Math.max(1, u * 0.8)
      ctx.beginPath()
      for (const s of m.dayStarts) { const px = bx + (s - from) * pxPerMs; ctx.moveTo(px, ry + rh * 0.2); ctx.lineTo(px, ry + rh * 0.92) }
      ctx.stroke()
      curve(from, to, bx, ry + rh * 0.2, rh * 0.72, pxPerMs, Math.round((to - from) / (20 * 60000)))
      // new and full moons above the wave
      for (const p of m.phases) {
        if (p.q % 2) continue
        const px = bx + (p.at - from) * pxPerMs
        phaseMark(px, ry + rh * 0.1, u * 7, p.q)
      }
    })
  } else {
    // a calendar month: each day its curve and its high waters
    const m = o.months[0]
    const lead = (o.firstWeekday[0] - 1 + 7) % 7
    const days = m.dayStarts.length - 1
    const weeks = Math.ceil((lead + days) / 7)
    const headH = u * 50
    const cw = w / 7, ch = (h - headH) / weeks
    ctx.fillStyle = rgba(pal.label, 0.85)
    ctx.font = body(u * 20, 600)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    o.weekdays.forEach((d, i) => ctx.fillText(d, x + cw * (i + 0.5), y + headH / 2))
    for (let d = 0; d < days; d++) {
      const cell = lead + d
      const cx0 = x + (cell % 7) * cw, cy0 = y + headH + Math.floor(cell / 7) * ch
      const from = m.dayStarts[d], to = m.dayStarts[d + 1]
      ctx.strokeStyle = rgba(pal.grid, 0.25)
      ctx.lineWidth = Math.max(1, u)
      ctx.strokeRect(cx0, cy0, cw, ch)
      ctx.fillStyle = pal.label
      ctx.font = body(u * 22, 600)
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(String(d + 1), cx0 + cw * 0.08, cy0 + ch * 0.07)
      const ph = m.phases.find((p) => p.at >= from && p.at < to)
      if (ph) phaseMark(cx0 + cw * 0.84, cy0 + ch * 0.13, Math.min(cw, ch) * 0.065, ph.q)
      const curveTop = cy0 + ch * 0.3, curveH = ch * (o.showTimes ? 0.38 : 0.6)
      ctx.save()
      ctx.beginPath(); ctx.rect(cx0, cy0, cw, ch); ctx.clip()
      curve(from, to, cx0, curveTop, curveH, cw / (to - from), 96)
      ctx.restore()
      if (o.showTimes) {
        const highs = o.extremes.filter((e) => e.high && e.at >= from && e.at < to).map((e) => o.clock(e.at))
        ctx.fillStyle = pal.text
        ctx.font = body(Math.min(u * 22, cw * 0.12))
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
        ctx.fillText(highs.join('  '), cx0 + cw / 2, cy0 + ch * 0.9)
      }
    }
  }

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
