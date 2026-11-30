import { FONTS, rgba } from '../star-map/render'
import { contours, projector, type Elevation, type MapData } from '../map/geo'
import {
  SEA, addLine, clipToMap, drawContours, drawCredit, drawFrame, drawLayer, drawMapBorder, drawText, finish, hexRgb, idOf, mapLayout, mix, perGrid, putGridImage,
  type MapLayout, type MapPalette, type Proj, type Shape,
} from '../map/render'

/**
 * Depth under the water: the elevation grid read against the water's surface, inside
 * the water areas of the map tiles (or wherever the ground is below sea level). The
 * surface is sea level for the sea; for a lake it is taken as the height of its flat
 * top (the 95th percentile of the ground inside it), so lakes with surveyed bottoms
 * (the Great Lakes) show their depths and others come out flat.
 */
export interface Depths {
  /** metres below the surface, -1 on land; grid-sized */
  depth: Float32Array
  surface: number
  max: number
}

export function depthsOf(e: Elevation, grid: Float32Array, water: MapData | null): Depths {
  return perGrid(grid, `depth|${idOf(water)}`, () => {
    const mask = new Uint8Array(e.w * e.h)
    if (water) {
      const c = document.createElement('canvas')
      c.width = e.w; c.height = e.h
      const cx = c.getContext('2d', { willReadFrequently: true })!
      const gp: Proj = { k: 1 / e.step, x: (mx) => (mx - e.x0) / e.step + 0.5, y: (my) => (e.y0 - my) / e.step + 0.5 }
      cx.fillStyle = '#fff'
      cx.beginPath()
      for (const poly of water.water) for (const ring of poly) { addLine(cx, gp, ring); cx.closePath() }
      cx.fill()
      const px = cx.getImageData(0, 0, e.w, e.h).data
      for (let i = 0; i < mask.length; i++) mask[i] = px[4 * i] > 127 ? 1 : 0
    }
    // without tiles fall back to "below sea level is sea" (which would flood the Dutch polders, hence the tiles)
    if (!water) for (let i = 0; i < mask.length; i++) if (e.data[i] < SEA) mask[i] = 1
    // every separate body of water (connected cells) gets its own surface
    const label = new Int32Array(mask.length).fill(-1)
    const depth = new Float32Array(e.w * e.h).fill(-1)
    const queue = new Int32Array(mask.length)
    let max = 0, surface = 0, biggest = 0
    for (let s = 0; s < mask.length; s++) {
      if (!mask[s] || label[s] >= 0) continue
      let head = 0, tail = 0
      queue[tail++] = s; label[s] = s
      while (head < tail) {
        const k = queue[head++], x = k % e.w
        for (const nb of [x > 0 ? k - 1 : -1, x < e.w - 1 ? k + 1 : -1, k - e.w, k + e.w]) {
          if (nb < 0 || nb >= mask.length || !mask[nb] || label[nb] >= 0) continue
          label[nb] = s; queue[tail++] = nb
        }
      }
      const hs = Array.from(queue.subarray(0, tail), (k) => e.data[k]).sort((a, b) => a - b)
      let level = hs[Math.floor((hs.length - 1) * 0.95)]
      if (level < 3) level = 0
      // a small patch (a river, a pond) slopes or is noise at this scale: keep it flat
      const flat = tail < mask.length * 0.002 && level > 0
      if (tail > biggest) { biggest = tail; surface = level }
      for (let q = 0; q < tail; q++) {
        const k = queue[q]
        depth[k] = flat ? 0 : Math.max(0, level - grid[k])
        // the deepest point from the raw grid: smoothing would make it shallower
        if (!flat && level - e.data[k] > max) max = level - e.data[k]
      }
    }
    return { depth, surface, max }
  })
}

export interface DepthOptions {
  elev: Elevation | null; grid: Float32Array | null; water: MapData | null; depths: Depths | null
  lat: number; lon: number; radius: number
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string
  interval: number; weight: number
  bands: boolean; lines: boolean; coast: boolean
  land: 'plain' | 'contours' | 'shaded'
  legend: boolean
  title: string; subtitle: string; lines2: string[]
}

const isDark = (c: string) => { const [r, g, b] = hexRgb(c); return 0.299 * r + 0.587 * g + 0.114 * b < 110 }
/** shallow → deep: the theme's water colour into the ink (on light paper) or into the night (on dark paper) */
const toHex = (rgb: string) => '#' + rgb.match(/\d+/g)!.map((v) => Number(v).toString(16).padStart(2, '0')).join('')
export const deepOf = (pal: MapPalette) => toHex(isDark(pal.bg) ? mix(pal.water, '#000000', 0.55) : mix(pal.water, pal.road, 0.72))

function waterPath(d: MapData, p: Proj) {
  const path = new Path2D()
  for (const poly of d.water) for (const ring of poly) {
    path.moveTo(p.x(ring[0]), p.y(ring[1]))
    for (let i = 2; i < ring.length; i += 2) path.lineTo(p.x(ring[i]), p.y(ring[i + 1]))
    path.closePath()
  }
  return path
}

function drawWater(ctx: CanvasRenderingContext2D, o: DepthOptions, p: Proj, L: MapLayout) {
  const e = o.elev!, dp = o.depths!, pal = o.palette
  const n = Math.max(1, Math.ceil(dp.max / o.interval))
  const A = hexRgb(pal.water), B = hexRgb(deepOf(pal))
  const shape = o.water ? waterPath(o.water, p) : null
  // the sea below the tiles' polygons (and lakes) is filled from the grid; the polygons give crisp shores
  if (o.bands) {
    putGridImage(ctx, e, p, perGrid(dp.depth, `img|${o.interval}|${pal.water}|${pal.road}|${pal.bg}`, () => {
      const c = document.createElement('canvas')
      c.width = e.w; c.height = e.h
      const cx = c.getContext('2d')!
      const img = cx.createImageData(e.w, e.h)
      for (let i = 0; i < dp.depth.length; i++) {
        const d = dp.depth[i]
        if (d < 0) continue
        const f = Math.min(1, Math.floor(d / o.interval) / Math.max(1, n - 1))
        img.data[4 * i] = A[0] + (B[0] - A[0]) * f; img.data[4 * i + 1] = A[1] + (B[1] - A[1]) * f; img.data[4 * i + 2] = A[2] + (B[2] - A[2]) * f
        img.data[4 * i + 3] = 255
      }
      cx.putImageData(img, 0, 0)
      return c
    }))
  } else if (shape) { ctx.fillStyle = pal.water; ctx.fill(shape) }
  if (o.lines) {
    const segs = perGrid(dp.depth, `segs|${o.interval}`, () => {
      const out: number[] = []
      contours(dp.depth, e.w, e.h, o.interval, o.interval * 0.5, (_L, x0, y0, x1, y1) => out.push(x0, y0, x1, y1))
      return Float32Array.from(out)
    })
    const ax = p.x(e.x0), sx = p.x(e.x0 + e.step) - ax, ay = p.y(e.y0), sy = p.y(e.y0 - e.step) - ay
    const path = new Path2D()
    for (let i = 0; i < segs.length; i += 4) { path.moveTo(ax + segs[i] * sx, ay + segs[i + 1] * sy); path.lineTo(ax + segs[i + 2] * sx, ay + segs[i + 3] * sy) }
    ctx.lineCap = 'round'
    ctx.strokeStyle = rgba(isDark(pal.bg) ? '#ffffff' : pal.road, o.bands ? 0.28 : 0.5)
    ctx.lineWidth = Math.max(0.4, L.unit * 0.8 * o.weight)
    ctx.stroke(path)
  }
  if (o.coast && o.water) {
    const shore = new Path2D()
    for (const l of o.water.shores) {
      shore.moveTo(p.x(l[0]), p.y(l[1]))
      for (let i = 2; i < l.length; i += 2) shore.lineTo(p.x(l[i]), p.y(l[i + 1]))
    }
    ctx.strokeStyle = pal.contourMajor
    ctx.lineWidth = Math.max(0.5, L.unit * 1.3 * o.weight)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke(shore)
  }
}

function drawLegend(ctx: CanvasRenderingContext2D, o: DepthOptions, L: MapLayout, family: string) {
  const dp = o.depths!, pal = o.palette
  const n = Math.max(1, Math.ceil(dp.max / o.interval))
  const show = Math.min(n, 12)
  const w = L.w * 0.32, h = L.unit * 14, sw = w / show
  const x = L.shape === 'circle' ? L.cx - w / 2 : L.x + L.w * 0.04, y = L.y + L.h - L.h * 0.05 - h
  const deep = deepOf(pal)
  ctx.save()
  ctx.fillStyle = rgba(pal.land, 0.85)
  ctx.fillRect(x - L.unit * 10, y - L.unit * 30, w + L.unit * 20, h + L.unit * 46)
  for (let i = 0; i < show; i++) {
    ctx.fillStyle = mix(pal.water, deep, show === 1 ? 0 : i / (show - 1))
    ctx.fillRect(x + i * sw, y, sw + 0.5, h)
  }
  ctx.font = `600 ${L.unit * 11}px ${family}`
  ctx.fillStyle = pal.text
  ctx.textBaseline = 'bottom'
  ctx.textAlign = 'left'
  ctx.fillText('0', x, y - L.unit * 5)
  ctx.textAlign = 'right'
  ctx.fillText(`${Math.round(Math.min(dp.max, show * o.interval)).toLocaleString('en').replace(/,/g, ' ')} m`, x + w, y - L.unit * 5)
  ctx.restore()
}

export function renderDepth(canvas: HTMLCanvasElement, width: number, height: number, o: DepthOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.elev), idOf(o.water), o.lat, o.lon, o.radius, o.shape, o.poster, pal, o.interval, o.weight, o.bands, o.lines, o.coast, o.land, o.legend, o.font])
  drawLayer(ctx, key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const proj = projector(o.lat, o.lon, L.cx, L.cy, L.w / 2 / o.radius)
    if (o.elev && o.grid && o.depths) {
      if (o.land !== 'plain') drawContours(lc, o.elev, proj, { ...pal, contour: mix(pal.land, pal.contour, 0.6), contourMajor: pal.contour }, L.unit,
        { interval: o.interval * 2, majorEvery: 5, weight: 0.7 * o.weight, sea: true, hillshade: o.land === 'shaded' ? 0.3 : 0, grid: o.grid })
      drawWater(lc, o, proj, L)
      if (o.legend && o.depths.max > 0) drawLegend(lc, o, L, family)
    }
    lc.restore()
  })
  if (o.border) drawMapBorder(ctx, L, pal.contourMajor)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines2)
  drawCredit(ctx, L, 'Depths: Terrain Tiles (Mapzen, AWS) · © OpenStreetMap contributors', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}
