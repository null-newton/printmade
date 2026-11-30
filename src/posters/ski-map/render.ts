import { FONTS, rgba } from '../star-map/render'
import { projector, type Elevation } from '../map/geo'
import {
  addLine, clipToMap, drawContours, drawCredit, drawFrame, drawLayer, drawMapBorder, drawText, finish, idOf, mapLayout, mix,
  type MapLayout, type MapPalette, type Proj, type Shape,
} from '../map/render'
import type { Difficulty, SkiArea } from './ski'

export type Grading = 'eu' | 'na'

export interface SkiOptions {
  area: SkiArea | null
  elev: Elevation | null; grid: Float32Array | null
  lat: number; lon: number; radius: number
  grading: Grading
  relief: 'contours' | 'shaded' | 'plain'
  lifts: boolean; areas: boolean; legend: boolean
  interval: number; weight: number
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string
  title: string; subtitle: string; lines: string[]
}

const GREEN = '#2f9e44', BLUE = '#2563c9', RED = '#d42a2a', ORANGE = '#e8862a'

/** Piste colour by difficulty: Europe grades blue/red/black, North America green/blue/black. "Black" is the theme's ink. */
export function pisteColor(d: Difficulty, g: Grading, pal: MapPalette) {
  if (d === 5) return ORANGE
  if (d < 0) return mix(pal.land, pal.minor, 0.7)
  if (g === 'eu') return [GREEN, BLUE, RED, pal.road, pal.road][d]
  return [GREEN, GREEN, BLUE, pal.road, pal.road][d]
}

/** Legend entries in the order skiers read them. */
export function legendOf(g: Grading, lang: 'en' | 'nl'): [Difficulty, string][] {
  const nl = lang === 'nl'
  return g === 'eu'
    ? [[0, nl ? 'Oefenpiste' : 'Beginner'], [1, nl ? 'Blauw' : 'Easy'], [2, nl ? 'Rood' : 'Intermediate'], [3, nl ? 'Zwart' : 'Difficult'], [5, nl ? 'Freeride' : 'Freeride']]
    : [[1, nl ? 'Makkelijk' : 'Easiest'], [2, nl ? 'Gemiddeld' : 'More difficult'], [3, nl ? 'Moeilijk' : 'Most difficult'], [4, nl ? 'Expert' : 'Experts only'], [5, nl ? 'Freeride' : 'Freeride']]
}

function drawArea(ctx: CanvasRenderingContext2D, o: SkiOptions, p: Proj, L: MapLayout) {
  const a = o.area!, pal = o.palette, u = L.unit
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (o.areas) {
    for (const d of [-1, 0, 1, 2, 3, 4, 5] as Difficulty[]) {
      ctx.beginPath()
      let any = false
      for (const pi of a.pistes) if (pi.area && pi.difficulty === d) { addLine(ctx, p, pi.line); ctx.closePath(); any = true }
      if (!any) continue
      ctx.globalAlpha = 0.16
      ctx.fillStyle = pisteColor(d, o.grading, pal)
      ctx.fill()
      ctx.globalAlpha = 1
    }
  }
  // easy first, so harder runs sit on top where they share a slope; experts get a double line in North America
  for (const d of [-1, 0, 1, 2, 3, 4, 5] as Difficulty[]) {
    ctx.beginPath()
    let any = false
    for (const pi of a.pistes) if (!pi.area && pi.difficulty === d) { addLine(ctx, p, pi.line); any = true }
    if (!any) continue
    const w = Math.max(0.8, u * 3 * o.weight)
    ctx.strokeStyle = pal.land
    ctx.lineWidth = w + u * 2.4
    ctx.stroke()
    ctx.strokeStyle = pisteColor(d, o.grading, pal)
    ctx.lineWidth = d === 4 && o.grading === 'na' ? w * 1.5 : w
    if (d === 5) ctx.setLineDash([u * 7, u * 5])
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (!o.lifts) return
  ctx.lineCap = 'butt'
  for (const kind of [2, 1, 0]) {
    ctx.beginPath()
    for (const l of a.lifts) if (l.kind === kind) addLine(ctx, p, l.line)
    ctx.strokeStyle = pal.text
    ctx.lineWidth = Math.max(0.6, u * (kind === 0 ? 2.2 : kind === 1 ? 1.6 : 1) * o.weight)
    if (kind === 2) ctx.setLineDash([u * 4, u * 3])
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.fillStyle = pal.text
  const r = u * 3.2 * Math.max(0.7, o.weight)
  ctx.beginPath()
  for (const l of a.lifts) {
    if (l.kind === 2) continue
    for (const k of [0, l.line.length - 2]) { const x = p.x(l.line[k]), y = p.y(l.line[k + 1]); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2) }
  }
  ctx.fill()
}

function drawLegend(ctx: CanvasRenderingContext2D, o: SkiOptions, L: MapLayout, lang: 'en' | 'nl') {
  const pal = o.palette, u = L.unit
  const f = FONTS[o.font] ?? FONTS.montserrat
  const items = legendOf(o.grading, lang)
  ctx.font = `600 ${u * 13}px ${f.body}`
  const gap = u * 18, sw = u * 24
  const widths = items.map(([, s]) => sw + u * 7 + ctx.measureText(s).width)
  const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1)
  let x = L.cx - total / 2
  const y = L.y + L.h - u * 28
  ctx.fillStyle = rgba(pal.land, 0.88)
  ctx.fillRect(x - u * 12, y - u * 16, total + u * 24, u * 32)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  items.forEach(([d, s], i) => {
    ctx.strokeStyle = pisteColor(d, o.grading, pal)
    ctx.lineWidth = u * 4
    if (d === 5) ctx.setLineDash([u * 5, u * 4])
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sw, y); ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = pal.text
    ctx.fillText(s, x + sw + u * 7, y)
    x += widths[i] + gap
  })
}

export function renderSki(canvas: HTMLCanvasElement, width: number, height: number, o: SkiOptions, lang: 'en' | 'nl', watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.area), idOf(o.elev), o.lat, o.lon, o.radius, o.grading, o.relief, o.lifts, o.areas, o.legend, o.interval, o.weight, o.shape, o.poster, pal, o.font, lang])
  drawLayer(ctx, key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const proj = projector(o.lat, o.lon, L.cx, L.cy, L.w / 2 / o.radius)
    if (o.relief !== 'plain' && o.elev && o.grid) {
      drawContours(lc, o.elev, proj, { ...pal, contour: mix(pal.land, pal.contour, 0.55), contourMajor: mix(pal.land, pal.contourMajor, 0.5) }, L.unit,
        { interval: o.interval, majorEvery: 5, weight: 0.8 * o.weight, sea: false, hillshade: o.relief === 'shaded' ? 0.32 : 0, grid: o.grid })
    }
    if (o.area) drawArea(lc, o, proj, L)
    if (o.legend) drawLegend(lc, o, L, lang)
    lc.restore()
  })
  if (o.border) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  drawCredit(ctx, L, 'Pistes © OpenStreetMap contributors · Elevation: Terrain Tiles (Mapzen, AWS)', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}
