import { rgba } from '../star-map/render'
import { artLayout, begin, drawStats, finishPoster, fontOf, type ArtPalette } from '../personal/art'
import type { Activity } from './activities'

export type Layout = 'grid' | 'overlay' | 'calendar'

export interface YearOptions {
  activities: Activity[]
  year: number
  layout: Layout
  /** grid: every route at the same scale (true sizes) rather than each filling its cell */
  sameScale: boolean
  weight: number
  stats: { label: string; value: string }[]
  monthNames: string[]
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

const RAD = Math.PI / 180

/** Local x/y in km around a reference latitude (equirectangular: fine at these sizes). */
function toKm(a: Activity, lat0: number, lon0: number) {
  const k = Math.cos(lat0 * RAD) * 111.32
  const xy: number[] = []
  for (let i = 0; i < a.pts.length; i += 2) xy.push((a.pts[i + 1] - lon0) * k, -(a.pts[i] - lat0) * 111.32)
  return xy
}

function bounds(xy: number[]) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < xy.length; i += 2) { x0 = Math.min(x0, xy[i]); x1 = Math.max(x1, xy[i]); y0 = Math.min(y0, xy[i + 1]); y1 = Math.max(y1, xy[i + 1]) }
  return { x0, x1, y0, y1, w: Math.max(1e-6, x1 - x0), h: Math.max(1e-6, y1 - y0) }
}

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0 }

export function renderYear(canvas: HTMLCanvasElement, width: number, height: number, o: YearOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)
  const acts = [...o.activities].sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
  const lw = Math.max(1, L.unit * (1 + 4 * o.weight))
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'

  // the figures take a band at the bottom of the artwork
  const shownStats = o.stats.filter((s) => s.value)
  const statsH = shownStats.length ? Math.min(L.h * 0.13, L.w * 0.16) : 0
  const area = { x: L.x, y: L.y, w: L.w, h: L.h - statsH * 1.3 }

  if (o.layout === 'grid' && acts.length) {
    // the most square cells that hold every route
    let cols = 1
    for (let c = 1; c <= acts.length; c++) {
      const rows = Math.ceil(acts.length / c)
      const cell = Math.min(area.w / c, area.h / rows)
      const best = Math.min(area.w / cols, area.h / Math.ceil(acts.length / cols))
      if (cell > best) cols = c
    }
    const rows = Math.ceil(acts.length / cols)
    const cell = Math.min(area.w / cols, area.h / rows)
    const gx = area.x + (area.w - cell * cols) / 2, gy = area.y + (area.h - cell * rows) / 2
    const shapes = acts.map((a) => {
      const lat0 = a.pts[0], lon0 = a.pts[1]
      const xy = toKm(a, lat0, lon0)
      return { xy, b: bounds(xy) }
    })
    const biggest = Math.max(...shapes.map((s) => Math.max(s.b.w, s.b.h)))
    ctx.strokeStyle = pal.ink
    ctx.lineWidth = Math.max(1, lw * Math.min(1, cell / (L.unit * 90)))
    shapes.forEach(({ xy, b }, i) => {
      const cx = gx + (i % cols + 0.5) * cell, cy = gy + (Math.floor(i / cols) + 0.5) * cell
      const s = (cell * 0.78) / (o.sameScale ? biggest : Math.max(b.w, b.h))
      const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2
      ctx.beginPath()
      for (let k = 0; k < xy.length; k += 2) {
        const x = cx + (xy[k] - mx) * s, y = cy + (xy[k + 1] - my) * s
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.stroke()
    })
  } else if (o.layout === 'overlay' && acts.length) {
    // centred on where most activities start; the frame holds nine in ten of them
    const lat0 = median(acts.map((a) => a.pts[0])), lon0 = median(acts.map((a) => a.pts[1]))
    const all = acts.map((a) => toKm(a, lat0, lon0))
    const reach = all.map((xy) => { let m = 0; for (let k = 0; k < xy.length; k += 2) m = Math.max(m, Math.abs(xy[k]) / area.w, Math.abs(xy[k + 1]) / area.h); return m })
    const sorted = [...reach].sort((a, b) => a - b)
    const r = sorted[Math.floor(0.9 * (sorted.length - 1))]
    const s = 0.46 / Math.max(1e-6, r)
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2
    ctx.save()
    ctx.beginPath(); ctx.rect(area.x, area.y, area.w, area.h); ctx.clip()
    ctx.strokeStyle = rgba(pal.ink, Math.max(0.12, Math.min(0.7, 9 / Math.sqrt(acts.length + 1) / 3)))
    ctx.lineWidth = lw
    for (const xy of all) {
      ctx.beginPath()
      for (let k = 0; k < xy.length; k += 2) {
        const x = cx + xy[k] * s, y = cy + xy[k + 1] * s
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = pal.accent
    ctx.beginPath(); ctx.arc(cx, cy, lw * 2.6, 0, Math.PI * 2); ctx.fill()
  } else if (o.layout === 'calendar') {
    // a row per month, a column per day; each dot as big as that day's distance
    const perDay = new Map<string, number>()
    for (const a of acts) if (a.start !== null) {
      const d = new Date(a.start), k = `${d.getUTCMonth()}-${d.getUTCDate()}`
      perDay.set(k, (perDay.get(k) ?? 0) + a.distance)
    }
    const most = Math.max(1, ...perDay.values())
    // months as rows on a wide poster, as columns on a tall one
    const tall = area.h > area.w
    const label = (tall ? area.h : area.w) * 0.05
    const along = ((tall ? area.h : area.w) - label) / 31, across = (tall ? area.w : area.h) / 12
    // days sit close together; months may spread out to fill the space
    const c = Math.min(along, across)
    const pm = Math.min(across, c * 2.4)
    const spanAcross = pm * 12, spanAlong = c * 31 + label
    const ox = area.x + (area.w - (tall ? spanAcross : spanAlong)) / 2
    const oy = area.y + (area.h - (tall ? spanAlong : spanAcross)) / 2
    ctx.font = `400 ${Math.min(c * 0.38, label * 0.5)}px ${font.body}`
    ctx.textBaseline = 'middle'
    for (let m = 0; m < 12; m++) {
      ctx.fillStyle = rgba(pal.text, 0.6)
      if (tall) { ctx.textAlign = 'center'; ctx.fillText(o.monthNames[m].toUpperCase(), ox + (m + 0.5) * pm, oy + label * 0.4) }
      else { ctx.textAlign = 'left'; ctx.fillText(o.monthNames[m].toUpperCase(), ox, oy + (m + 0.5) * pm) }
      const days = new Date(Date.UTC(o.year, m + 1, 0)).getUTCDate()
      for (let d = 1; d <= days; d++) {
        const x = tall ? ox + (m + 0.5) * pm : ox + label + (d - 0.5) * c
        const y = tall ? oy + label + (d - 0.5) * c : oy + (m + 0.5) * pm
        const v = perDay.get(`${m}-${d}`)
        ctx.beginPath()
        if (v) {
          ctx.fillStyle = pal.ink
          ctx.arc(x, y, c * (0.12 + 0.3 * Math.sqrt(v / most)), 0, Math.PI * 2)
        } else {
          ctx.fillStyle = pal.soft
          ctx.arc(x, y, c * 0.07, 0, Math.PI * 2)
        }
        ctx.fill()
      }
    }
  }

  if (statsH) drawStats(ctx, shownStats, { cx: L.cx, y: L.y + L.h - statsH * 0.15, maxW: L.w, size: statsH * 0.42, valueFont: font.title, valueWeight: font.titleWeight, labelFont: font.body, color: pal.text })
  finishPoster(ctx, L, o, watermark)
}
