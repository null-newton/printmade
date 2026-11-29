import { FONTS, drawTextBlock, drawWatermark, rgba, type Palette } from '../star-map/render'
import { begin } from '../personal/art'
import { skyLayout } from '../sky/layout'
import type { SkyPoint } from './sunpath'

export interface SunPathOptions {
  /** one analemma per clock hour */
  loops: { hour: number; points: SkyPoint[] }[]
  /** solstice and equinox day paths: label, points */
  arcs: { label: string; points: SkyPoint[] }[]
  /** the highlighted day: its path and where the Sun stood at each loop's hour */
  highlight: { label: string; path: SkyPoint[]; suns: SkyPoint[] } | null
  /** day index of the 1st of each month, for the month marks on the loops */
  monthStarts: number[]
  projection: 'dome' | 'horizon'
  marks: 'dots' | 'line'
  south: boolean
  compass: [string, string, string, string]
  layout: 'poster' | 'art'
  frame: boolean
  palette: Palette
  font: string
  glow: boolean
  title: string
  subtitle: string
  lines: string[]
}

const RAD = Math.PI / 180
const hourLabel = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export function renderSunPath(canvas: HTMLCanvasElement, width: number, height: number, o: SunPathOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = FONTS[o.font] ?? FONTS.playfair
  const L = skyLayout(W, H, o.layout === 'poster')
  const u = Math.min(L.w, L.h) / 1000
  const hasSky = pal.sky.toLowerCase() !== pal.bg.toLowerCase()

  // ---- projection
  let project: (p: SkyPoint) => [number, number]
  let horizonPath: () => void
  // facing the Sun: south in the northern hemisphere, north in the southern
  const facing = o.south ? 0 : 180
  if (o.projection === 'dome') {
    const R = Math.min(L.w, L.h) / 2 * 0.9
    const cx = L.cx, cy = L.cy
    // looking up with the Sun's side of the sky at the bottom: east on the left (north hem.)
    const rot = (facing - 180) * RAD
    project = (p) => {
      const r = (R * (90 - Math.max(-8, p.alt))) / 90
      const a = p.az * RAD - rot
      return [cx - r * Math.sin(a), cy - r * Math.cos(a)]
    }
    horizonPath = () => { ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2) }
    if (hasSky) { ctx.fillStyle = pal.sky; horizonPath(); ctx.fill() }
    // altitude circles and azimuth spokes
    ctx.strokeStyle = rgba(pal.grid, 0.22)
    ctx.lineWidth = Math.max(1, u * 1)
    for (const alt of [30, 60]) { ctx.beginPath(); ctx.arc(cx, cy, (R * (90 - alt)) / 90, 0, Math.PI * 2); ctx.stroke() }
    ctx.beginPath()
    for (let az = 0; az < 360; az += 45) { const [x, y] = project({ alt: 0, az }); ctx.moveTo(cx, cy); ctx.lineTo(x, y) }
    ctx.stroke()
    ctx.strokeStyle = rgba(pal.ring, 0.9)
    ctx.lineWidth = Math.max(1, u * 2.2)
    horizonPath(); ctx.stroke()
    ctx.fillStyle = pal.label
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = `600 ${u * 22}px ${font.body}`
    o.compass.forEach((c, i) => { const [x, y] = project({ alt: 0, az: i * 90 }); const dx = x - cx, dy = y - cy, k = 1 + (u * 34) / R; ctx.fillText(c, cx + dx * k, cy + dy * k) })
  } else {
    // panorama: azimuth across, altitude up, the horizon low on the page
    const all = [...o.loops.flatMap((l) => l.points), ...o.arcs.flatMap((a) => a.points), ...(o.highlight?.path ?? [])].filter((p) => p.alt > 0)
    const rel = (az: number) => ((az - facing + 540) % 360) - 180
    let span = 60, top = 30
    for (const p of all) { span = Math.max(span, Math.abs(rel(p.az))); top = Math.max(top, p.alt) }
    span = Math.min(180, span * 1.06); top *= 1.1
    const groundH = L.h * 0.12
    const x0 = L.x, x1 = L.x + L.w, base = L.y + L.h - groundH, sky = base - L.y
    project = (p) => [L.cx + (rel(p.az) / span) * (L.w / 2), base - (Math.max(-6, p.alt) / top) * sky]
    horizonPath = () => { ctx.beginPath(); ctx.rect(x0, L.y, L.w, sky) }
    if (hasSky) { ctx.fillStyle = pal.sky; ctx.fillRect(x0, L.y, L.w, sky) }
    ctx.fillStyle = rgba(pal.line, 0.1)
    ctx.fillRect(x0, base, L.w, groundH)
    ctx.strokeStyle = rgba(pal.grid, 0.22)
    ctx.lineWidth = Math.max(1, u * 1)
    ctx.beginPath()
    for (let alt = 15; alt < top; alt += 15) { const y = base - (alt / top) * sky; ctx.moveTo(x0, y); ctx.lineTo(x1, y) }
    ctx.stroke()
    ctx.strokeStyle = rgba(pal.ring, 0.9)
    ctx.lineWidth = Math.max(1, u * 2.2)
    ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x1, base); ctx.stroke()
    ctx.fillStyle = pal.label
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.font = `600 ${u * 22}px ${font.body}`
    for (let i = 0; i < 8; i++) {
      const az = i * 45
      if (Math.abs(rel(az)) > span) continue
      const [x] = project({ alt: 0, az })
      if (i % 2 === 0) ctx.fillText(o.compass[i / 2], x, base + u * 16)
      ctx.strokeStyle = rgba(pal.ring, 0.6)
      ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base + u * (i % 2 ? 6 : 10)); ctx.stroke()
    }
  }

  ctx.save()
  horizonPath(); ctx.clip()

  const polyline = (pts: SkyPoint[], closed = false) => {
    ctx.beginPath()
    let pen = false
    for (const p of pts) {
      if (p.alt < -6) { pen = false; continue }
      const [x, y] = project(p)
      if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true }
    }
    if (closed && pts.every((p) => p.alt >= -6)) ctx.closePath()
  }

  // ---- day paths at the solstices and equinoxes
  ctx.setLineDash([u * 7, u * 6])
  ctx.strokeStyle = rgba(pal.line, 0.55)
  ctx.lineWidth = Math.max(1, u * 1.5)
  for (const a of o.arcs) { polyline(a.points); ctx.stroke() }
  ctx.setLineDash([])

  // ---- the analemmas
  for (const loop of o.loops) {
    if (o.marks === 'line') {
      ctx.strokeStyle = pal.star
      ctx.lineWidth = Math.max(1, u * 2.6)
      polyline(loop.points, true); ctx.stroke()
    } else {
      ctx.fillStyle = pal.star
      loop.points.forEach((p, i) => {
        if (p.alt < 0 || i % 2) return
        const [x, y] = project(p)
        ctx.beginPath(); ctx.arc(x, y, u * 3.1, 0, Math.PI * 2); ctx.fill()
      })
    }
    // a slightly bigger mark on the 1st of each month
    ctx.fillStyle = pal.star
    for (const d of o.monthStarts) {
      const p = loop.points[d]
      if (!p || p.alt < 0) continue
      const [x, y] = project(p)
      ctx.beginPath(); ctx.arc(x, y, u * 6, 0, Math.PI * 2); ctx.fill()
    }
  }

  // ---- the highlighted day
  if (o.highlight) {
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = Math.max(1, u * 2.4)
    polyline(o.highlight.path); ctx.stroke()
    for (const s of o.highlight.suns) {
      if (s.alt < 0) continue
      const [x, y] = project(s)
      if (o.glow) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, u * 34)
        g.addColorStop(0, rgba(pal.ring, 0.45)); g.addColorStop(1, rgba(pal.ring, 0))
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(x, y, u * 34, 0, Math.PI * 2); ctx.fill()
      }
      ctx.fillStyle = pal.ring
      ctx.beginPath(); ctx.arc(x, y, u * 11, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = pal.sky
      ctx.lineWidth = Math.max(1, u * 2)
      ctx.stroke()
    }
  }
  ctx.restore()

  // ---- labels: hour above each loop, season names at the end of each day path
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
  ctx.fillStyle = pal.label
  ctx.font = `600 ${u * 19}px ${font.body}`
  for (const loop of o.loops) {
    const top = loop.points.reduce((a, b) => (b.alt > a.alt ? b : a))
    if (top.alt < 2) continue
    const [x, y] = project(top)
    ctx.fillText(hourLabel(loop.hour), x, y - u * 14)
  }
  ctx.font = `400 ${u * 17}px ${font.body}`
  ctx.fillStyle = rgba(pal.label, 0.85)
  for (const a of o.arcs) {
    // label on the morning side, south-east of the observer (north-east in the southern hemisphere),
    // where the stacked paths are well apart
    const top = a.points.reduce((p, q) => (q.alt > p.alt ? q : p))
    if (top.alt < 1) continue
    const off = (az: number) => Math.abs(((az - facing + 540) % 360) - 180 + 60)
    const up = a.points.filter((p) => p.alt > 2)
    const at = up.reduce((p, q) => (off(q.az) < off(p.az) ? q : p), up[0] ?? top)
    const [x, y] = project(at)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    ctx.fillText(a.label, x + u * 12, y - u * 6)
  }
  ctx.textAlign = 'center'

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
