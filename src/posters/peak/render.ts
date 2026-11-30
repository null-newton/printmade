import { FONTS } from '../star-map/render'
import { projector, type Elevation } from '../map/geo'
import {
  SEA, clipToMap, drawContours, drawCredit, drawFrame, drawLayer, drawMapBorder, drawPeak, drawText, finish, gridImage, hexRgb, idOf, mapLayout, peakIn,
  putGridImage, sampleGrid, unproject, type MapLayout, type MapPalette, type Proj, type Shape,
} from '../map/render'

export type PeakStyle = 'contours' | 'ridges' | 'bands'

export interface PeakOptions {
  elev: Elevation | null; grid: Float32Array | null
  lat: number; lon: number; radius: number
  style: PeakStyle
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string
  interval: number; weight: number; hillshade: number; sea: boolean; peak: boolean
  /** ridgelines: number of lines and height exaggeration */
  rows: number; lift: number
  title: string; subtitle: string; lines: string[]
}

/**
 * Stacked elevation profiles, back to front: each line is a west–east cut through the
 * land, raised by the height, and filled below with the paper so nearer ridges hide
 * those behind them.
 */
function drawRidges(ctx: CanvasRenderingContext2D, e: Elevation, grid: Float32Array, p: Proj, L: MapLayout, pal: MapPalette, o: PeakOptions) {
  const inv = unproject(p)
  const lo = o.sea ? Math.max(0, e.min) : e.min
  const range = Math.max(50, e.max - lo)
  const gap = L.h / (o.rows + 2)
  const amp = gap * 14 * o.lift
  const steps = 360
  const dx = L.w / steps
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(0.6, L.unit * 1.5 * o.weight)
  ctx.strokeStyle = pal.contourMajor
  ctx.fillStyle = pal.land
  // start above the map so the first lines' peaks may rise into it
  for (let r = 0; r <= o.rows + 1; r++) {
    const base = L.y + gap * (r + 1.5)
    const my = inv.my(base)
    const path = new Path2D()
    for (let s = 0; s <= steps; s++) {
      const x = L.x + s * dx
      let v = sampleGrid(e, grid, inv.mx(x), my)
      if (!Number.isFinite(v)) v = lo
      if (o.sea && v < 0) v = 0
      const y = base - ((v - lo) / range) * amp
      if (s) path.lineTo(x, y); else path.moveTo(x, y)
    }
    const area = new Path2D(path)
    area.lineTo(L.x + L.w, L.y + L.h + amp); area.lineTo(L.x, L.y + L.h + amp); area.closePath()
    ctx.fill(area)
    ctx.stroke(path)
  }
}

/** Layer tints: every contour band filled a step darker, from the paper up to the heavy line colour. */
function drawBands(ctx: CanvasRenderingContext2D, e: Elevation, grid: Float32Array, p: Proj, pal: MapPalette, interval: number, sea: boolean) {
  const lo = sea ? Math.max(0, e.min) : e.min
  const band = interval * 5
  const n = Math.max(1, Math.ceil((e.max - lo) / band))
  const A = hexRgb(pal.land), B = hexRgb(pal.contour)
  putGridImage(ctx, e, p, gridImage(e, `bands|${band}|${sea}|${pal.land}|${pal.contour}|${idOf(grid)}`, (img) => {
    for (let i = 0; i < e.w * e.h; i++) {
      const v = grid[i]
      if (sea && e.data[i] < SEA) continue
      const f = Math.min(1, Math.floor((v - lo) / band) / n) * 0.85
      img.data[4 * i] = A[0] + (B[0] - A[0]) * f; img.data[4 * i + 1] = A[1] + (B[1] - A[1]) * f; img.data[4 * i + 2] = A[2] + (B[2] - A[2]) * f
      img.data[4 * i + 3] = 255
    }
  }))
}

export function renderPeak(canvas: HTMLCanvasElement, width: number, height: number, o: PeakOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.elev), idOf(o.grid), o.lat, o.lon, o.radius, o.style, o.shape, o.poster, pal, o.interval, o.weight, o.sea, o.hillshade, o.peak, o.rows, o.lift, o.font])
  drawLayer(ctx, key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const proj = projector(o.lat, o.lon, L.cx, L.cy, L.w / 2 / o.radius)
    if (o.elev && o.grid) {
      if (o.style === 'ridges') drawRidges(lc, o.elev, o.grid, proj, L, pal, o)
      else {
        if (o.style === 'bands') drawBands(lc, o.elev, o.grid, proj, pal, o.interval, o.sea)
        drawContours(lc, o.elev, proj, pal, L.unit, { interval: o.interval, majorEvery: 5, weight: o.weight, sea: o.sea, hillshade: o.hillshade, grid: o.grid })
      }
      if (o.peak && o.style !== 'ridges') { const pk = peakIn(o.elev, proj, L); if (pk && pk.v > 0) drawPeak(lc, pk, L.unit, pal, family) }
    }
    lc.restore()
  })
  if (o.border) drawMapBorder(ctx, L, pal.contourMajor)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  drawCredit(ctx, L, 'Elevation: Terrain Tiles (Mapzen, AWS)', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}
