import { FONTS, drawTextBlock, drawWatermark, rgba, type Palette } from '../star-map/render'
import type { DayLight } from './sun'

export interface DaylightOptions {
  days: DayLight[]
  /** day indexes of the equinoxes and solstices */
  seasons: number[]
  year: number
  /** 'radial': a year clock, each day a spoke from midnight (centre) to midnight (edge); 'chart': days across, hours up */
  shape: 'radial' | 'chart'
  twilight: boolean
  curves: boolean
  hours: boolean
  months: boolean
  seasonMarks: boolean
  centerYear: boolean
  /** night blue, sunset orange and golden daylight instead of the theme's colours */
  natural: boolean
  /** day index to mark, or null */
  highlight: number | null
  ring: 'none' | 'thin' | 'double' | 'ticks'
  palette: Palette
  font: string
  glow: boolean
  layout: 'poster' | 'map'
  frame: boolean
  title: string
  subtitle: string
  lines: string[]
  lang: 'en' | 'nl'
  watermark?: string
}

const NATURAL = { night: '#0a1230', bands: ['#16224d', '#2a3a76', '#d98a62', '#f5c766'] }

function hex(c: string): [number, number, number] {
  const h = c.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function mix(a: string, b: string, f: number) {
  const A = hex(a), B = hex(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`
}

export function monthNames(lang: 'en' | 'nl') {
  const f = new Intl.DateTimeFormat(lang === 'nl' ? 'nl-BE' : 'en-GB', { month: 'short', timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, m) => f.format(Date.UTC(2001, m, 15)).replace('.', '').toUpperCase())
}

/** Draw the whole daylight poster into a canvas of the given pixel size. */
export function renderDaylight(canvas: HTMLCanvasElement, width: number, height: number, opt: DaylightOptions) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = opt.palette
  const font = FONTS[opt.font] ?? FONTS.playfair
  const labelFont = (size: number, weight = 400) => `${weight} ${size}px ${font.body}`

  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)

  const margin = Math.min(W, H) * 0.09
  const poster = opt.layout === 'poster'
  const textH = poster ? Math.min(H * 0.24, W * 0.36) : 0
  const areaH = H - 2 * margin - textH
  const areaTop = margin

  if (opt.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }

  const night = opt.natural ? NATURAL.night : pal.sky
  const dayColor = mix(pal.sky, pal.star, 0.9)
  const bandColors = opt.natural ? NATURAL.bands : [0.13, 0.26, 0.46].map((f) => mix(pal.sky, pal.star, f)).concat(dayColor)
  const levels = opt.twilight ? [0, 1, 2, 3] : [3]
  const N = opt.days.length
  const months = monthNames(opt.lang)
  const monthStart = Array.from({ length: 13 }, (_, m) => Math.round((Date.UTC(opt.year, m, 1) - Date.UTC(opt.year, 0, 1)) / 86400000))
  const gridColor = rgba(opt.natural ? '#ffffff' : pal.grid, 0.28)
  const ink = opt.natural ? '#fff7e6' : pal.ring
  // a seam of 2% of a day either side hides antialiasing gaps between neighbouring days
  const SEAM = 0.02

  if (opt.shape === 'radial') {
    const ringPad = opt.months ? 0.085 : opt.ring === 'none' ? 0 : 0.035
    const D = Math.min(W - 2 * margin, areaH) / (1 + 2 * ringPad)
    const R = D / 2, cx = W / 2, cy = areaTop + areaH / 2, unit = D / 1000
    const r0 = R * 0.24, r1 = R * 0.97
    const rad = (h: number) => r0 + ((r1 - r0) * h) / 24
    const ang = (day: number) => -Math.PI / 2 + (2 * Math.PI * day) / N
    const polar = (day: number, r: number): [number, number] => [cx + r * Math.cos(ang(day)), cy + r * Math.sin(ang(day))]

    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip()
    ctx.fillStyle = night
    ctx.fillRect(cx - R, cy - R, D, D)
    if (opt.glow) {
      const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, R)
      g.addColorStop(0, rgba(opt.natural ? '#f5c766' : pal.milky, 0))
      g.addColorStop(0.5, rgba(opt.natural ? '#f5c766' : pal.milky, 0.12))
      g.addColorStop(1, rgba(opt.natural ? '#f5c766' : pal.milky, 0))
      ctx.fillStyle = g
      ctx.fillRect(cx - R, cy - R, D, D)
    }
    for (const L of levels) {
      ctx.beginPath()
      for (const d of opt.days) {
        const a0 = ang(d.index - SEAM), a1 = ang(d.index + 1 + SEAM)
        for (const [from, to] of d.bands[L]) {
          ctx.moveTo(cx + rad(to) * Math.cos(a0), cy + rad(to) * Math.sin(a0))
          ctx.arc(cx, cy, rad(to), a0, a1)
          ctx.arc(cx, cy, rad(from), a1, a0, true)
          ctx.closePath()
        }
      }
      ctx.fillStyle = bandColors[L]
      ctx.fill()
    }

    if (opt.hours) {
      ctx.strokeStyle = gridColor
      ctx.lineWidth = Math.max(0.6, unit * 1)
      ctx.beginPath()
      for (let h = 0; h <= 24; h += 3) { ctx.moveTo(cx + rad(h), cy); ctx.arc(cx, cy, rad(h), 0, Math.PI * 2) }
      for (let m = 0; m < 12; m++) { const [x0, y0] = polar(monthStart[m], r0), [x1, y1] = polar(monthStart[m], r1); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1) }
      ctx.stroke()
    }
    if (opt.seasonMarks) {
      ctx.strokeStyle = rgba(ink, 0.7)
      ctx.lineWidth = Math.max(0.7, unit * 1.2)
      ctx.setLineDash([unit * 4, unit * 4])
      ctx.beginPath()
      for (const s of opt.seasons) { const [x0, y0] = polar(s + 0.5, r0), [x1, y1] = polar(s + 0.5, R); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1) }
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (opt.curves) {
      ctx.strokeStyle = ink
      ctx.lineWidth = Math.max(0.8, unit * 1.8)
      ctx.lineJoin = 'round'
      for (const key of ['rise', 'set'] as const) {
        ctx.beginPath()
        let prev: number | null = null
        for (const d of opt.days) {
          const h = d[key]
          if (h === null) { prev = null; continue }
          const [x, y] = polar(d.index + 0.5, rad(h))
          if (prev === null || Math.abs(h - prev) > 3) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
          prev = h
        }
        ctx.stroke()
      }
    }
    if (opt.highlight !== null && opt.days[opt.highlight]) {
      const d = opt.days[opt.highlight]
      ctx.strokeStyle = ink
      ctx.lineWidth = Math.max(1, unit * 2.4)
      const [x0, y0] = polar(d.index + 0.5, r0), [x1, y1] = polar(d.index + 0.5, R)
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
      for (const h of [d.rise, d.set]) {
        if (h === null) continue
        const [x, y] = polar(d.index + 0.5, rad(h))
        ctx.fillStyle = night
        ctx.beginPath(); ctx.arc(x, y, unit * 8, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = ink
        ctx.beginPath(); ctx.arc(x, y, unit * 5.5, 0, Math.PI * 2); ctx.fill()
      }
    }
    // hour labels along the year's seam (1 January, top)
    if (opt.hours) {
      ctx.font = labelFont(unit * 13, 600)
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      // dark text where the label sits on 31 December's daylight, light text on night and twilight
      const last = opt.days[N - 1]
      for (const h of [0, 6, 12, 18, 24]) {
        const y = cy - rad(h) + (h === 24 ? unit * 10 : h === 0 ? -unit * 10 : 0)
        const inDay = last.bands[3].some(([a, b]) => h > a + 0.3 && h < b - 0.3)
        ctx.fillStyle = inDay ? rgba(night, 0.85) : rgba(opt.natural ? '#ffffff' : pal.label, 0.85)
        ctx.fillText(`${String(h).padStart(2, '0')}:00`, cx - unit * 7, y)
      }
    }
    if (opt.centerYear) {
      ctx.fillStyle = opt.natural ? '#fff7e6' : pal.label
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `${font.titleWeight} ${r0 * 0.5}px ${font.title}`
      ctx.fillText(String(opt.year), cx, cy + r0 * 0.04)
    }
    ctx.restore()

    // ring
    ctx.strokeStyle = pal.ring
    if (opt.ring !== 'none') {
      ctx.lineWidth = Math.max(1, unit * 2.2)
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke()
      if (opt.ring === 'double' || opt.ring === 'ticks') {
        ctx.lineWidth = Math.max(0.8, unit * 1.1)
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0, Math.PI * 2); ctx.stroke()
      }
      if (opt.ring === 'ticks') {
        ctx.lineWidth = Math.max(0.6, unit * 1)
        ctx.beginPath()
        for (let i = 0; i < N; i++) {
          const len = monthStart.includes(i) ? 0.03 : i % 7 === 0 ? 0.018 : 0.009
          const [x0, y0] = polar(i, R), [x1, y1] = polar(i, R * (1 + len))
          ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
        }
        ctx.stroke()
      }
    }
    if (opt.months) {
      const base = opt.ring === 'none' ? R : R * (opt.ring === 'thin' ? 1.0 : 1.03)
      const rm = base + unit * (opt.ring === 'ticks' ? 48 : 34)
      ctx.fillStyle = rgba(pal.label, 0.9)
      ctx.font = labelFont(unit * 17, 600)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let m = 0; m < 12; m++) {
        const [x, y] = polar((monthStart[m] + monthStart[m + 1]) / 2, rm)
        ctx.fillText(months[m], x, y)
      }
    }
    if (poster) drawTextBlock(ctx, { W, H, margin, textH, unit }, font, pal, opt.title, opt.subtitle, opt.lines)
  } else {
    const unit = Math.min(W - 2 * margin, areaH) / 1000
    const labelW = opt.hours ? unit * 62 : 0
    const monthH = opt.months ? unit * 44 : 0
    const x0 = margin + labelW, x1 = W - margin - labelW * 0.35
    const chartH = Math.min(areaH - monthH, (x1 - x0) * 0.9)
    const y0 = areaTop + (areaH - monthH - chartH) / 2, y1 = y0 + chartH
    const X = (day: number) => x0 + ((x1 - x0) * day) / N
    const Y = (h: number) => y1 - ((y1 - y0) * h) / 24

    ctx.fillStyle = night
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
    for (const L of levels) {
      ctx.beginPath()
      for (const d of opt.days) for (const [from, to] of d.bands[L]) ctx.rect(X(d.index - SEAM), Y(to), X(1 + 2 * SEAM) - x0, Y(from) - Y(to))
      ctx.fillStyle = bandColors[L]
      ctx.fill()
    }
    if (opt.hours) {
      ctx.strokeStyle = gridColor
      ctx.lineWidth = Math.max(0.6, unit * 1)
      ctx.beginPath()
      for (let h = 3; h < 24; h += 3) { ctx.moveTo(x0, Y(h)); ctx.lineTo(x1, Y(h)) }
      for (let m = 1; m < 12; m++) { ctx.moveTo(X(monthStart[m]), y0); ctx.lineTo(X(monthStart[m]), y1) }
      ctx.stroke()
      ctx.fillStyle = rgba(pal.label, 0.9)
      ctx.font = labelFont(unit * 14, 600)
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      for (let h = 0; h <= 24; h += 3) ctx.fillText(String(h % 24 === 0 && h ? 24 : h).padStart(2, '0') + ':00', x0 - unit * 10, Y(h))
    }
    if (opt.seasonMarks) {
      ctx.strokeStyle = rgba(ink, 0.7)
      ctx.lineWidth = Math.max(0.7, unit * 1.2)
      ctx.setLineDash([unit * 4, unit * 4])
      ctx.beginPath()
      for (const s of opt.seasons) { ctx.moveTo(X(s + 0.5), y0); ctx.lineTo(X(s + 0.5), y1) }
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (opt.curves) {
      ctx.strokeStyle = ink
      ctx.lineWidth = Math.max(0.8, unit * 1.8)
      ctx.lineJoin = 'round'
      for (const key of ['rise', 'set'] as const) {
        ctx.beginPath()
        let prev: number | null = null
        for (const d of opt.days) {
          const h = d[key]
          if (h === null) { prev = null; continue }
          if (prev === null || Math.abs(h - prev) > 3) ctx.moveTo(X(d.index + 0.5), Y(h))
          else ctx.lineTo(X(d.index + 0.5), Y(h))
          prev = h
        }
        ctx.stroke()
      }
    }
    if (opt.highlight !== null && opt.days[opt.highlight]) {
      const d = opt.days[opt.highlight]
      ctx.strokeStyle = ink
      ctx.lineWidth = Math.max(1, unit * 2.4)
      ctx.beginPath(); ctx.moveTo(X(d.index + 0.5), y0); ctx.lineTo(X(d.index + 0.5), y1); ctx.stroke()
      for (const h of [d.rise, d.set]) {
        if (h === null) continue
        ctx.fillStyle = night
        ctx.beginPath(); ctx.arc(X(d.index + 0.5), Y(h), unit * 8, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = ink
        ctx.beginPath(); ctx.arc(X(d.index + 0.5), Y(h), unit * 5.5, 0, Math.PI * 2); ctx.fill()
      }
    }
    if (opt.ring !== 'none') {
      ctx.strokeStyle = pal.ring
      ctx.lineWidth = Math.max(1, unit * 2.2)
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
      if (opt.ring === 'double' || opt.ring === 'ticks') {
        const g = unit * 9
        ctx.lineWidth = Math.max(0.8, unit * 1.1)
        ctx.strokeRect(x0 - g, y0 - g, x1 - x0 + 2 * g, y1 - y0 + 2 * g)
      }
      if (opt.ring === 'ticks') {
        ctx.lineWidth = Math.max(0.6, unit * 1)
        ctx.beginPath()
        for (let i = 0; i <= N; i++) {
          const len = monthStart.includes(i) || i === N ? 14 : i % 7 === 0 ? 8 : 4
          ctx.moveTo(X(i), y1); ctx.lineTo(X(i), y1 + unit * len)
        }
        ctx.stroke()
      }
    }
    if (opt.months) {
      ctx.fillStyle = rgba(pal.label, 0.9)
      ctx.font = labelFont(unit * 15, 600)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let m = 0; m < 12; m++) ctx.fillText(months[m], X((monthStart[m] + monthStart[m + 1]) / 2), y1 + monthH * 0.62)
    }
    if (poster) drawTextBlock(ctx, { W, H, margin, textH, unit }, font, pal, opt.title, opt.subtitle, opt.lines)
  }

  if (opt.watermark) drawWatermark(ctx, W, H, opt.watermark, font.body)
}
