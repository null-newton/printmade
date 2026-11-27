import { FONTS, drawTextBlock, drawWatermark, fitFont, rgba, spacedText, type Palette } from '../star-map/render'
import { phaseName, type DayPhase } from './phases'

export interface CalendarOptions {
  span: 'year' | 'month'
  year: number
  /** 1–12; the month shown when span is 'month' */
  month: number
  /** One entry per month of the year (index 0 = January). Only `month` is needed for a month poster. */
  months: DayPhase[][]
  /** Day to circle: { month 1–12, day }, or null */
  highlight: { month: number; day: number } | null
  /** Large moon above the calendar, for the highlighted moment */
  hero: { phase: number; illumination: number } | null
  /** Southern-hemisphere view: the lit side is mirrored */
  south: boolean
  /** 1 = weeks start on Monday, 7 = on Sunday */
  weekStart: 1 | 7
  phaseLabels: boolean
  palette: Palette
  font: string
  glow: boolean
  layout: 'poster' | 'calendar'
  frame: boolean
  title: string
  subtitle: string
  lines: string[]
  lang: 'en' | 'nl'
  watermark?: string
}

const LOCALE = { en: 'en-GB', nl: 'nl-BE' }

/**
 * A moon disc: the dark side as a faint disc with a fine outline, the lit part
 * bounded by the limb and the terminator ellipse. Waxing moons are lit on the
 * right as seen from the northern hemisphere.
 */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, phase: number, k: number, lit: string, south: boolean, glow = false) {
  if (glow && k > 0.02) {
    const g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.9)
    g.addColorStop(0, rgba(lit, 0.22 * k))
    g.addColorStop(1, rgba(lit, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.fill()
  }
  ctx.fillStyle = rgba(lit, 0.13)
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = rgba(lit, 0.3)
  ctx.lineWidth = Math.max(0.5, Math.min(r * 0.035, r * 0.008 + 1))
  ctx.stroke()
  if (k < 0.004) return
  const waxing = phase < 0.5
  ctx.save()
  ctx.translate(x, y)
  if (waxing === south) ctx.rotate(Math.PI)
  ctx.fillStyle = lit
  ctx.beginPath()
  if (k > 0.996) ctx.arc(0, 0, r, 0, Math.PI * 2)
  else {
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false)
    if (k >= 0.5) ctx.ellipse(0, 0, r * (2 * k - 1), r, 0, Math.PI / 2, (3 * Math.PI) / 2, false)
    else ctx.ellipse(0, 0, r * (1 - 2 * k), r, 0, Math.PI / 2, -Math.PI / 2, true)
  }
  ctx.fill()
  ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Draw the whole moon-calendar poster into a canvas of the given pixel size. */
export function renderCalendar(canvas: HTMLCanvasElement, width: number, height: number, opt: CalendarOptions) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = opt.palette
  const font = FONTS[opt.font] ?? FONTS.playfair
  const body = (size: number, weight = 400) => `${weight} ${size}px ${font.body}`

  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)

  const margin = Math.min(W, H) * 0.085
  const poster = opt.layout === 'poster'
  const textH = poster ? Math.min(H * 0.22, W * 0.32) : 0
  const unit = Math.min(W, H) / 1000

  if (opt.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }

  // ---- panel: when the theme's sky differs from the paper, the moons sit on a sky-coloured card
  let x0 = margin, y0 = margin, cw = W - 2 * margin, ch = H - 2 * margin - textH - (poster ? margin * 0.25 : 0)
  if (pal.sky.toLowerCase() !== pal.bg.toLowerCase()) {
    ctx.fillStyle = pal.sky
    roundRect(ctx, x0, y0, cw, ch, Math.min(cw, ch) * 0.025)
    ctx.fill()
    const pad = Math.min(cw, ch) * 0.06
    x0 += pad; y0 += pad; cw -= 2 * pad; ch -= 2 * pad
  }
  const onPanel = pal.label

  // ---- hero moon
  if (opt.hero) {
    // the grid keeps the height it naturally needs at this width; the moon takes what's left
    const weeks = (() => {
      const days = opt.months[opt.month - 1] ?? []
      const lead = ((days[0]?.weekday ?? 1) - opt.weekStart + 7) % 7
      return Math.ceil((lead + days.length) / 7)
    })()
    const natural = opt.span === 'year' ? ((cw * 0.92) / 31) * 0.4 * (3.2 * 12 + 3) : (cw / 7) * (weeks * 1.2 + 1)
    const heroH = Math.max(ch * 0.18, Math.min(ch - natural, ch * 0.45, cw * 0.6))
    const r = heroH * 0.4
    drawMoon(ctx, x0 + cw / 2, y0 + heroH * 0.45, r, opt.hero.phase, opt.hero.illumination, pal.star, opt.south, opt.glow)
    y0 += heroH
    ch -= heroH
  }

  const isHighlight = (m: number, d: number) => opt.highlight?.month === m && opt.highlight.day === d
  const ringAround = (x: number, y: number, r: number) => {
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = Math.max(1, r * 0.09)
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  }

  if (opt.span === 'year') {
    const monthNames = Array.from({ length: 12 }, (_, i) =>
      new Intl.DateTimeFormat(LOCALE[opt.lang], { month: 'short', timeZone: 'UTC' }).format(Date.UTC(opt.year, i, 15)).replace('.', '').toUpperCase())
    // months as rows (31 columns) or as columns (31 rows): whichever gives bigger moons
    const asRows = (() => {
      const rowsR = Math.min((cw * 0.92) / 31, (ch * 0.94) / 12.6)
      const colsR = Math.min((cw * 0.92) / 12, (ch * 0.95) / 32)
      return rowsR >= colsR
    })()
    const labelSpace = asRows ? cw * 0.08 : ch * 0.045
    const daySpace = asRows ? ch * 0.045 : cw * 0.06
    const nDays = 31, nMonths = 12
    const cellDay = asRows ? (cw - labelSpace) / nDays : (ch - labelSpace) / nDays
    const cellMonth = asRows ? (ch - daySpace) / nMonths : (cw - daySpace) / nMonths
    const r = Math.min(cellDay, cellMonth) * (asRows ? 0.4 : 0.38)
    // keep the grid compact and centred along the month axis
    const step = Math.min(cellMonth, r * (asRows ? 3.4 : 3.2))
    const usedMonth = step * nMonths
    const monthOrigin = (asRows ? y0 + daySpace + (ch - daySpace - usedMonth) / 2 : x0 + daySpace + (cw - daySpace - usedMonth) / 2)
    const dayOrigin = asRows ? x0 + labelSpace : y0 + labelSpace
    const at = (mi: number, d: number): [number, number] => {
      const a = dayOrigin + (d - 0.5) * cellDay
      const b = monthOrigin + (mi + 0.5) * step
      return asRows ? [a, b] : [b, a]
    }

    ctx.textBaseline = 'middle'
    // day numbers
    ctx.fillStyle = rgba(onPanel, 0.65)
    ctx.font = body(Math.min(cellDay * 0.42, r * 1.05))
    ctx.textAlign = 'center'
    for (let d = 1; d <= nDays; d++) {
      if (asRows) ctx.fillText(String(d), at(0, d)[0], monthOrigin - daySpace * 0.35)
      else { ctx.textAlign = 'right'; ctx.fillText(String(d), monthOrigin - daySpace * 0.2, at(0, d)[1]) }
    }
    // month labels
    ctx.fillStyle = rgba(onPanel, 0.9)
    const mSize = asRows ? Math.min(labelSpace * 0.3, step * 0.36) : Math.min(step * 0.3, labelSpace * 0.55)
    ctx.font = body(mSize, 600)
    for (let mi = 0; mi < nMonths; mi++) {
      const [x, y] = at(mi, 1)
      if (asRows) { ctx.textAlign = 'left'; ctx.fillText(monthNames[mi], x0, y) }
      else spacedText(ctx, monthNames[mi], x, y - cellDay * 0.5 - labelSpace * 0.45, mSize * 0.12)
    }
    // moons
    opt.months.forEach((days, mi) => {
      for (const d of days) {
        const [x, y] = at(mi, d.day)
        drawMoon(ctx, x, y, r, d.phase, d.illumination, pal.star, opt.south)
        if (isHighlight(mi + 1, d.day)) ringAround(x, y, r * 1.45)
      }
    })
  } else {
    const days = opt.months[opt.month - 1] ?? []
    const first = days[0]?.weekday ?? 1
    const lead = (first - opt.weekStart + 7) % 7
    const rows = Math.ceil((lead + days.length) / 7)
    const headH = ch * 0.07
    const cellW = cw / 7
    const cellH = Math.min((ch - headH) / rows, cellW * 1.35)
    const gridTop = y0 + headH + (ch - headH - cellH * rows) / 2
    const r = Math.min(cellW * 0.34, cellH * 0.3)

    // month name
    const monthName = new Intl.DateTimeFormat(LOCALE[opt.lang], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(opt.year, opt.month - 1, 15)).toUpperCase()
    ctx.fillStyle = rgba(onPanel, 0.9)
    const mSize = fitFont(ctx, monthName, font.body, 600, headH * 0.34, cw, 0.3)
    ctx.font = body(mSize, 600)
    ctx.textBaseline = 'middle'
    spacedText(ctx, monthName, x0 + cw / 2, gridTop - headH * 0.75, mSize * 0.3)
    // weekday header
    ctx.fillStyle = rgba(onPanel, 0.6)
    ctx.font = body(Math.min(headH * 0.2, cellW * 0.16), 600)
    ctx.textAlign = 'center'
    for (let i = 0; i < 7; i++) {
      const iso = ((opt.weekStart - 1 + i) % 7) + 1 // 1 = Monday
      const name = new Intl.DateTimeFormat(LOCALE[opt.lang], { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, iso)).replace('.', '').toUpperCase()
      ctx.fillText(name, x0 + (i + 0.5) * cellW, gridTop - headH * 0.22)
    }
    // days
    for (const d of days) {
      const idx = lead + d.day - 1
      const cx = x0 + ((idx % 7) + 0.5) * cellW
      const cy = gridTop + Math.floor(idx / 7) * cellH + cellH * 0.42
      drawMoon(ctx, cx, cy, r, d.phase, d.illumination, pal.star, opt.south)
      if (isHighlight(opt.month, d.day)) ringAround(cx, cy, r * 1.3)
      ctx.fillStyle = rgba(onPanel, 0.75)
      ctx.font = body(r * 0.42, 600)
      ctx.textAlign = 'center'
      ctx.fillText(String(d.day), cx, cy + r * 1.62)
      if (opt.phaseLabels && d.principal !== undefined) {
        ctx.fillStyle = rgba(onPanel, 0.6)
        const label = phaseName(d, opt.lang).toUpperCase()
        const size = fitFont(ctx, label, font.body, 400, r * 0.27, cellW * 0.92, 0.1)
        ctx.font = body(size)
        spacedText(ctx, label, cx, cy + r * 2.1, size * 0.1)
      }
    }
  }

  if (poster) drawTextBlock(ctx, { W, H, margin, textH, unit }, font, pal, opt.title, opt.subtitle, opt.lines)
  if (opt.watermark) drawWatermark(ctx, W, H, opt.watermark, font.body)
}
