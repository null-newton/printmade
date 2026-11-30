import { FONTS, drawTextBlock, drawWatermark, rgba } from '../star-map/render'
import { isVectorContext } from '../shared/vectorPdf'
import { Lru, contours, type Elevation, type MapData, type RoadClass, type Track, mercX, mercY } from './geo'

export interface MapPalette {
  bg: string; land: string; water: string; green: string; road: string; minor: string; rail: string; building: string
  text: string; accent: string; contour: string; contourMajor: string
}

export const MAP_THEMES: Record<string, { name: { en: string; nl: string }; font: string; palette: MapPalette }> = {
  minimal: { name: { en: 'Minimal', nl: 'Minimaal' }, font: 'montserrat',
    palette: { bg: '#ffffff', land: '#ffffff', water: '#dde5ea', green: '#eff1ea', road: '#1d1d1f', minor: '#6b6c70', rail: '#9a9a9a', building: '#e9e9e9', text: '#1d1d1f', accent: '#d2452f', contour: '#b3b7bc', contourMajor: '#55595f' } },
  noir: { name: { en: 'Noir', nl: 'Noir' }, font: 'montserrat',
    palette: { bg: '#0d0d0d', land: '#0d0d0d', water: '#232a30', green: '#141814', road: '#f2f2f2', minor: '#9d9d9d', rail: '#5c5c5c', building: '#1d1d1d', text: '#f2f2f2', accent: '#e8b04a', contour: '#4a4a4a', contourMajor: '#a3a3a3' } },
  paper: { name: { en: 'Paper', nl: 'Papier' }, font: 'cormorant',
    palette: { bg: '#f5f0e6', land: '#f5f0e6', water: '#c8d5da', green: '#e4e4cf', road: '#1c2333', minor: '#5d6578', rail: '#9a937f', building: '#e8dfcf', text: '#1c2333', accent: '#b5523b', contour: '#c3b89f', contourMajor: '#6f6650' } },
  midnight: { name: { en: 'Midnight', nl: 'Middernacht' }, font: 'playfair',
    palette: { bg: '#0b1026', land: '#0e1533', water: '#1a2557', green: '#111a3d', road: '#d3dbff', minor: '#7884bd', rail: '#4d5891', building: '#141d45', text: '#f4f6ff', accent: '#ffd27a', contour: '#36447e', contourMajor: '#8f9dda' } },
  blueprint: { name: { en: 'Blueprint', nl: 'Blauwdruk' }, font: 'mono',
    palette: { bg: '#123a6b', land: '#14427a', water: '#0d3058', green: '#17487f', road: '#e6f0ff', minor: '#9bb8e0', rail: '#6d8fbf', building: '#1a4c88', text: '#e6f0ff', accent: '#ffcf5a', contour: '#5379ad', contourMajor: '#b5cdf0' } },
  forest: { name: { en: 'Forest', nl: 'Woud' }, font: 'playfair',
    palette: { bg: '#11231c', land: '#142a21', water: '#1d3c42', green: '#18342a', road: '#efe4c6', minor: '#a99f80', rail: '#6f6852', building: '#1b3228', text: '#efe4c6', accent: '#e0a458', contour: '#3c5745', contourMajor: '#a2ab8a' } },
  blush: { name: { en: 'Blush', nl: 'Poederroze' }, font: 'josefin',
    palette: { bg: '#f2ddd5', land: '#f2ddd5', water: '#e2c3b9', green: '#ead6cb', road: '#3b2b30', minor: '#7d6368', rail: '#b8978f', building: '#eacfc5', text: '#3b2b30', accent: '#b33a3a', contour: '#d3aca0', contourMajor: '#8d6a66' } },
}

export type Shape = 'rect' | 'circle' | 'full'

export interface MapLayout {
  W: number; H: number; margin: number; textH: number; unit: number
  /** map area */
  x: number; y: number; w: number; h: number; cx: number; cy: number
  shape: Shape
  /** band for an elevation profile, when asked for */
  profile: { x: number; y: number; w: number; h: number } | null
}

/** Where the map, the optional profile band and the text go on the poster. */
export function mapLayout(W: number, H: number, shape: Shape, poster: boolean, profile = false): MapLayout {
  const margin = Math.min(W, H) * 0.08
  const textH = poster ? Math.min(H * 0.22, W * 0.34) : 0
  let bottom = H - margin - textH
  let prof: MapLayout['profile'] = null
  if (profile) {
    const ph = Math.min(H * 0.09, (bottom - margin) * 0.16)
    prof = { x: margin, y: bottom - ph, w: W - 2 * margin, h: ph }
    bottom -= ph + margin * 0.35
  }
  let x = margin, y = margin, w = W - 2 * margin, h = bottom - margin
  if (shape === 'full') {
    x = 0; y = 0; w = W
    h = poster || profile ? bottom - (profile ? 0 : margin * 0.15) : H
  } else if (shape === 'circle') {
    const d = Math.min(w, h)
    x += (w - d) / 2; y += (h - d) / 2; w = h = d
  }
  return { W, H, margin, textH, unit: Math.min(w, h) / 1000, x, y, w, h, cx: x + w / 2, cy: y + h / 2, shape, profile: prof }
}

export function clipToMap(ctx: CanvasRenderingContext2D, L: MapLayout) {
  ctx.beginPath()
  if (L.shape === 'circle') ctx.arc(L.cx, L.cy, L.w / 2, 0, Math.PI * 2)
  else ctx.rect(L.x, L.y, L.w, L.h)
  ctx.clip()
}

export function drawMapBorder(ctx: CanvasRenderingContext2D, L: MapLayout, color: string) {
  if (L.shape === 'full') return
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, L.unit * 2.2)
  ctx.beginPath()
  if (L.shape === 'circle') ctx.arc(L.cx, L.cy, L.w / 2, 0, Math.PI * 2)
  else ctx.rect(L.x, L.y, L.w, L.h)
  ctx.stroke()
}

export function drawFrame(ctx: CanvasRenderingContext2D, L: MapLayout, color: string) {
  ctx.strokeStyle = rgba(color, 0.75)
  ctx.lineWidth = Math.max(1, Math.min(L.W, L.H) * 0.0016)
  const inset = L.margin * 0.42
  ctx.strokeRect(inset, inset, L.W - 2 * inset, L.H - 2 * inset)
}

/** Data credit, small in the bottom margin (OpenStreetMap's licence asks for it on every map). */
export function drawCredit(ctx: CanvasRenderingContext2D, L: MapLayout, text: string, color: string, family: string) {
  ctx.save()
  ctx.font = `400 ${Math.max(6, L.unit * 9)}px ${family}`
  ctx.fillStyle = rgba(color, 0.5)
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, L.W - L.margin * 0.5, L.H - L.margin * 0.3)
  ctx.restore()
}

export function drawText(ctx: CanvasRenderingContext2D, L: MapLayout, fontId: string, pal: MapPalette, title: string, subtitle: string, lines: string[]) {
  const font = FONTS[fontId] ?? FONTS.montserrat
  drawTextBlock(ctx, { W: L.W, H: L.H, margin: L.margin, textH: L.textH, unit: Math.min(L.W - 2 * L.margin, L.H) / 1000 }, font, pal, title, subtitle, lines)
}

export function finish(ctx: CanvasRenderingContext2D, W: number, H: number, fontId: string, watermark?: string) {
  if (watermark) drawWatermark(ctx, W, H, watermark, (FONTS[fontId] ?? FONTS.montserrat).body)
}

// ---------- drawn-layer cache ----------

const objIds = new WeakMap<object, number>()
let nextId = 1
/** Stable id for an object (data sets, grids, tracks) to put in a cache key. */
export function idOf(o: object | null | undefined) {
  if (!o) return 0
  let id = objIds.get(o)
  if (!id) objIds.set(o, (id = nextId++))
  return id
}
const bigLayers = new Lru<string, HTMLCanvasElement>(3)
const smallLayers = new Lru<string, HTMLCanvasElement>(24)

/**
 * The map part of a poster drawn into its own canvas and kept, keyed by everything
 * that changes it. Editing the title or the frame then only redraws the text over
 * the cached map. Print-size exports are drawn fresh and not kept.
 */
export function cachedLayer(key: string, W: number, H: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const px = W * H
  const store = px <= 400_000 ? smallLayers : px <= 6_500_000 ? bigLayers : null
  const id = `${W}x${H}|${key}`
  const hit = store?.get(id)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  draw(c.getContext('2d')!)
  store?.set(id, c)
  return c
}

/** Draw the map part through `cachedLayer`, or straight onto the page for a vector PDF. */
export function drawLayer(ctx: CanvasRenderingContext2D, key: string, W: number, H: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (isVectorContext(ctx)) { ctx.save(); draw(ctx); ctx.restore(); return }
  ctx.drawImage(cachedLayer(key, W, H, draw), 0, 0)
}

/** Linear mercator-metre → pixel transform. */
export interface Proj { x: (mx: number) => number; y: (my: number) => number; k: number }

export function addLine(ctx: CanvasRenderingContext2D, p: Proj, l: Float64Array) {
  ctx.moveTo(p.x(l[0]), p.y(l[1]))
  for (let i = 2; i < l.length; i += 2) ctx.lineTo(p.x(l[i]), p.y(l[i + 1]))
}

const ROAD_WIDTH: Record<RoadClass, number> = { motorway: 3.4, primary: 2.6, tertiary: 2, street: 1.35, service: 0.9, path: 0.65 }

export interface StreetLayers { water: boolean; green: boolean; rails: boolean; buildings: boolean; paths: boolean; weight: number }

/**
 * Fill polygons in small batches: one path holding thousands of overlapping polygons
 * is very slow to rasterise. Polygons smaller than a pixel or off the canvas are skipped.
 * Tile polygons keep their winding (holes run the other way), so the non-zero rule fills
 * them right even where neighbouring tiles overlap in their buffers.
 */
export function fillPolygons(ctx: CanvasRenderingContext2D, polys: Float64Array[][], p: Proj, color: string) {
  const W = ctx.canvas.width, H = ctx.canvas.height
  ctx.fillStyle = color
  let n = 0
  ctx.beginPath()
  for (const poly of polys) {
    // A tile feature can be a multipolygon spread over the whole tile (buildings are
    // merged per tile), so each ring is culled on its own, never the feature by its
    // first ring. A hole that is dropped is off the canvas or under a pixel, so
    // filling over it does not show.
    for (const ring of poly) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (let i = 0; i < ring.length; i += 2) {
        const x = p.x(ring[i]), y = p.y(ring[i + 1])
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      }
      if (x1 < 0 || y1 < 0 || x0 > W || y0 > H || (x1 - x0 < 1 && y1 - y0 < 1)) continue
      addLine(ctx, p, ring); ctx.closePath()
      n++
    }
    // flush between features only, so a ring and its holes share one fill
    if (n >= 64) { ctx.fill(); ctx.beginPath(); n = 0 }
  }
  ctx.fill()
}

export function drawStreets(ctx: CanvasRenderingContext2D, d: MapData, p: Proj, pal: MapPalette, unit: number, o: StreetLayers) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (o.green) fillPolygons(ctx, d.green, p, pal.green)
  if (o.water) {
    fillPolygons(ctx, d.water, p, pal.water)
    if (d.waterways.length) {
      ctx.beginPath()
      for (const l of d.waterways) addLine(ctx, p, l)
      ctx.strokeStyle = pal.water
      ctx.lineWidth = Math.max(0.8, unit * 2.6 * o.weight)
      ctx.stroke()
    }
  }
  if (o.buildings) fillPolygons(ctx, d.buildings, p, pal.building)
  if (o.rails && d.rails.length) {
    ctx.beginPath()
    for (const l of d.rails) addLine(ctx, p, l)
    ctx.strokeStyle = pal.rail
    ctx.lineWidth = Math.max(0.5, unit * 1 * o.weight)
    ctx.setLineDash([unit * 5, unit * 3])
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const cls of ['path', 'service', 'street', 'tertiary', 'primary', 'motorway'] as RoadClass[]) {
    if (!o.paths && (cls === 'path' || cls === 'service')) continue
    const lines = d.roads[cls]
    if (!lines.length) continue
    ctx.beginPath()
    for (const l of lines) addLine(ctx, p, l)
    ctx.strokeStyle = cls === 'path' || cls === 'service' ? pal.minor : pal.road
    ctx.lineWidth = Math.max(0.4, unit * ROAD_WIDTH[cls] * o.weight)
    ctx.stroke()
  }
}

export function mix(a: string, b: string, f: number) {
  const h = (c: string) => { const n = parseInt(c.replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
  const A = h(a), B = h(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`
}

export interface ContourLayers {
  interval: number
  /** every n-th line is drawn heavier */
  majorEvery: number
  weight: number
  /** fill ground below sea level with the water colour (and draw no contours there) */
  sea: boolean
  /** hill shading strength 0–1 (computed from the raw grid, so ridges stay crisp) */
  hillshade: number
  /** grid smoothed for contouring (same size as the elevation grid) */
  grid: Float32Array
}

// Everything here depends only on the elevation grid (not on the poster size or the text),
// so it is computed once per grid and reused for every redraw, thumbnail and export.
const gridCache = new WeakMap<object, Map<string, unknown>>()
export function perGrid<T>(owner: object, key: string, make: () => T): T {
  let m = gridCache.get(owner)
  if (!m) gridCache.set(owner, (m = new Map()))
  if (!m.has(key)) m.set(key, make())
  return m.get(key) as T
}

export const SEA = -2

/** Contour segments in grid coordinates: [x0, y0, x1, y1, …] for ordinary and for heavier lines. */
function contourSegments(grid: Float32Array, w: number, h: number, interval: number, majorEvery: number, sea: boolean) {
  return perGrid(grid, `c|${interval}|${majorEvery}|${sea}`, () => {
    const minor: number[] = [], major: number[] = []
    const majorStep = interval * majorEvery
    contours(grid, w, h, interval, sea ? 0 : -Infinity, (L, x0, y0, x1, y1) => {
      (Math.abs(L / majorStep - Math.round(L / majorStep)) < 1e-6 ? major : minor).push(x0, y0, x1, y1)
    })
    return { minor: Float32Array.from(minor), major: Float32Array.from(major) }
  })
}

export function gridImage(e: Elevation, key: string, fill: (img: ImageData) => void) {
  return perGrid(e, key, () => {
    const c = document.createElement('canvas')
    c.width = e.w; c.height = e.h
    const cx = c.getContext('2d')!
    const img = cx.createImageData(e.w, e.h)
    fill(img)
    cx.putImageData(img, 0, 0)
    return c
  })
}

export function drawContours(ctx: CanvasRenderingContext2D, e: Elevation, p: Proj, pal: MapPalette, unit: number, o: ContourLayers) {
  const { w, h } = e
  // grid index → pixel is linear
  const ax = p.x(e.x0), sx = p.x(e.x0 + e.step) - ax
  const ay = p.y(e.y0), sy = p.y(e.y0 - e.step) - ay
  const put = (c: HTMLCanvasElement) => {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(c, ax - sx / 2, ay - sy / 2, sx * w, sy * h)
  }
  if (o.sea) {
    put(gridImage(e, `sea|${pal.water}`, (img) => {
      const hex = parseInt(pal.water.slice(1, 7), 16)
      for (let i = 0; i < w * h; i++) {
        if (e.data[i] >= SEA) continue
        img.data[4 * i] = (hex >> 16) & 255; img.data[4 * i + 1] = (hex >> 8) & 255; img.data[4 * i + 2] = hex & 255; img.data[4 * i + 3] = 255
      }
    }))
  }
  if (o.hillshade > 0) {
    put(gridImage(e, `shade|${o.hillshade}|${o.sea}`, (img) => {
      // light from the north-west, 45° up; only the shadows are drawn.
      // standard hillshade: aspect from (east − west, south − north); a 315° (NW) sun is 135° in this frame
      const zen = 45 * (Math.PI / 180), az = (135 * Math.PI) / 180
      const g = e.data
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const k = j * w + i
        if (o.sea && g[k] < SEA) continue
        const dzdx = (g[k + 1] - g[k - 1]) / (2 * e.step), dzdy = (g[k + w] - g[k - w]) / (2 * e.step)
        const slope = Math.atan(Math.hypot(dzdx, dzdy) * 1.6)
        const aspect = Math.atan2(dzdy, -dzdx)
        const shade = Math.cos(zen) * Math.cos(slope) + Math.sin(zen) * Math.sin(slope) * Math.cos(az - aspect)
        img.data[4 * k + 3] = Math.max(0, Math.min(255, (0.72 - shade) * 255 * o.hillshade * 1.4))
      }
    }))
  }
  const segs = contourSegments(o.grid, w, h, o.interval, o.majorEvery, o.sea)
  const path = (a: Float32Array) => {
    const pth = new Path2D()
    for (let i = 0; i < a.length; i += 4) { pth.moveTo(ax + a[i] * sx, ay + a[i + 1] * sy); pth.lineTo(ax + a[i + 2] * sx, ay + a[i + 3] * sy) }
    return pth
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = pal.contour
  ctx.lineWidth = Math.max(0.4, unit * 0.9 * o.weight)
  ctx.stroke(path(segs.minor))
  ctx.strokeStyle = pal.contourMajor
  ctx.lineWidth = Math.max(0.6, unit * 1.8 * o.weight)
  ctx.stroke(path(segs.major))
}

/** Highest point per grid, found once. */
function gridPeak(e: Elevation) {
  return perGrid(e, 'peak-order', () => {
    // indexes sorted from high to low, so the first one inside the map area is its highest point
    // (only the upper half of the range: the highest point in view is nearly always there)
    const cut = e.min + (e.max - e.min) * 0.5
    const idx: number[] = []
    for (let i = 0; i < e.data.length; i++) if (e.data[i] >= cut) idx.push(i)
    idx.sort((a, b) => e.data[b] - e.data[a])
    return Int32Array.from(idx)
  })
}

/** Highest point of the grid inside the map area, as pixels and metres. */
export function peakIn(e: Elevation, p: Proj, L: MapLayout) {
  const inArea = (x: number, y: number) => L.shape === 'circle' ? Math.hypot(x - L.cx, y - L.cy) < L.w / 2 * 0.94 : x > L.x + L.w * 0.03 && x < L.x + L.w * 0.97 && y > L.y + L.h * 0.03 && y < L.y + L.h * 0.97
  for (const k of gridPeak(e)) {
    const x = p.x(e.x0 + (k % e.w) * e.step), y = p.y(e.y0 - Math.floor(k / e.w) * e.step)
    if (inArea(x, y)) return { x, y, v: e.data[k] }
  }
  return null
}

export function drawPeak(ctx: CanvasRenderingContext2D, peak: { x: number; y: number; v: number }, unit: number, pal: MapPalette, family: string) {
  const s = unit * 9
  ctx.fillStyle = pal.contourMajor
  ctx.beginPath(); ctx.moveTo(peak.x, peak.y - s); ctx.lineTo(peak.x + s * 0.9, peak.y + s * 0.6); ctx.lineTo(peak.x - s * 0.9, peak.y + s * 0.6); ctx.closePath(); ctx.fill()
  ctx.font = `600 ${unit * 14}px ${family}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.lineJoin = 'round'
  ctx.lineWidth = unit * 5
  const label = `${Math.round(peak.v).toLocaleString('en').replace(/,/g, ' ')} m`
  ctx.strokeStyle = pal.land
  ctx.strokeText(label, peak.x, peak.y + s)
  ctx.fillStyle = pal.text
  ctx.fillText(label, peak.x, peak.y + s)
}

export type Marker = 'pin' | 'heart' | 'dot' | 'none'

export function drawMarker(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, kind: Marker, color: string, halo: string) {
  if (kind === 'none') return
  ctx.save()
  ctx.lineWidth = size * 0.18
  ctx.strokeStyle = halo
  ctx.fillStyle = color
  ctx.beginPath()
  if (kind === 'dot') ctx.arc(x, y, size * 0.45, 0, Math.PI * 2)
  else if (kind === 'heart') {
    const s = size * 0.62
    ctx.moveTo(x, y + s * 0.95)
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.8, y - s * 1.35, x, y - s * 0.45)
    ctx.bezierCurveTo(x + s * 0.8, y - s * 1.35, x + s * 1.6, y - s * 0.1, x, y + s * 0.95)
  } else {
    // map pin with its tip on the point
    const r = size * 0.42, cy = y - size * 0.95
    ctx.arc(x, cy, r, Math.PI * 0.82, Math.PI * 0.18)
    ctx.lineTo(x, y)
    ctx.closePath()
  }
  ctx.stroke()
  ctx.fill()
  if (kind === 'pin') {
    ctx.fillStyle = halo
    ctx.beginPath(); ctx.arc(x, y - size * 0.95, size * 0.15, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

export function drawRoute(ctx: CanvasRenderingContext2D, t: Track, p: Proj, pal: MapPalette, unit: number, width: number, markers: boolean) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const path = new Path2D()
  for (let i = 0; i < t.pts.length; i += 3) {
    const x = p.x(mercX(t.pts[i + 1])), y = p.y(mercY(t.pts[i]))
    if (i) path.lineTo(x, y); else path.moveTo(x, y)
  }
  ctx.strokeStyle = pal.land
  ctx.lineWidth = unit * (4 + 4) * width
  ctx.stroke(path)
  ctx.strokeStyle = pal.accent
  ctx.lineWidth = unit * 4 * width
  ctx.stroke(path)
  if (!markers) return
  const end = t.pts.length - 3
  const sx = p.x(mercX(t.pts[1])), sy = p.y(mercY(t.pts[0]))
  const ex = p.x(mercX(t.pts[end + 1])), ey = p.y(mercY(t.pts[end]))
  const r = unit * 7 * Math.max(1, width)
  ctx.lineWidth = r * 0.45
  ctx.strokeStyle = pal.land
  ctx.fillStyle = pal.road
  ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.stroke(); ctx.fill()
  ctx.fillStyle = pal.land
  ctx.beginPath(); ctx.arc(ex, ey, r * 0.45, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = pal.accent
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke(); ctx.fill()
}

/** Elevation along the route, distance across. */
export function drawProfile(ctx: CanvasRenderingContext2D, t: Track, box: { x: number; y: number; w: number; h: number }, pal: MapPalette, unit: number, family: string) {
  const d: number[] = [0], e: number[] = []
  for (let i = 0; i < t.pts.length; i += 3) {
    if (i) {
      const la1 = t.pts[i - 3] * Math.PI / 180, la2 = t.pts[i] * Math.PI / 180, dl = (t.pts[i + 1] - t.pts[i - 2]) * Math.PI / 180
      d.push(d[d.length - 1] + 6371 * Math.acos(Math.min(1, Math.sin(la1) * Math.sin(la2) + Math.cos(la1) * Math.cos(la2) * Math.cos(dl))))
    }
    e.push(t.pts[i + 2])
  }
  const valid = e.filter(Number.isFinite)
  if (valid.length < 2) return
  const lo = Math.min(...valid), hi = Math.max(...valid)
  const span = Math.max(30, hi - lo)
  const total = d[d.length - 1] || 1
  const X = (km: number) => box.x + (box.w * km) / total
  const Y = (m: number) => box.y + box.h - (box.h * 0.88 * (m - lo)) / span
  const path = new Path2D()
  let started = false
  for (let i = 0; i < e.length; i++) {
    if (!Number.isFinite(e[i])) continue
    if (started) path.lineTo(X(d[i]), Y(e[i])); else { path.moveTo(X(d[i]), Y(e[i])); started = true }
  }
  const area = new Path2D(path)
  area.lineTo(box.x + box.w, box.y + box.h); area.lineTo(box.x, box.y + box.h); area.closePath()
  ctx.fillStyle = mix(pal.bg, pal.accent, 0.22)
  ctx.fill(area)
  ctx.strokeStyle = pal.accent
  ctx.lineWidth = Math.max(0.8, unit * 1.6)
  ctx.lineJoin = 'round'
  ctx.stroke(path)
  ctx.strokeStyle = rgba(pal.text, 0.35)
  ctx.lineWidth = Math.max(0.6, unit * 0.8)
  ctx.beginPath(); ctx.moveTo(box.x, box.y + box.h); ctx.lineTo(box.x + box.w, box.y + box.h); ctx.stroke()
  ctx.font = `600 ${unit * 12}px ${family}`
  ctx.fillStyle = rgba(pal.text, 0.7)
  ctx.textBaseline = 'bottom'
  ctx.textAlign = 'left'
  ctx.fillText(`${Math.round(hi)} m`, box.x, box.y + box.h * 0.1)
  ctx.textAlign = 'right'
  ctx.fillText(`${(Math.round(total * 10) / 10).toLocaleString()} km`, box.x + box.w, box.y + box.h - unit * 4)
}

// ---------- helpers for the newer map posters ----------

/** '#rrggbb' → [r, g, b] */
export function hexRgb(c: string): [number, number, number] {
  const n = parseInt(c.replace('#', '').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Pixel → mercator metres, the inverse of a `Proj`. */
export function unproject(p: Proj) {
  const ax = p.x(0), ay = p.y(0)
  return { mx: (x: number) => (x - ax) / p.k, my: (y: number) => (ay - y) / p.k }
}

/** Bilinear elevation (or any grid on the elevation's raster) at mercator metres; NaN outside the grid. */
export function sampleGrid(e: Elevation, grid: Float32Array, mx: number, my: number) {
  const gx = (mx - e.x0) / e.step, gy = (e.y0 - my) / e.step
  if (gx < 0 || gy < 0 || gx > e.w - 1 || gy > e.h - 1) return NaN
  const i = Math.min(e.w - 2, Math.floor(gx)), j = Math.min(e.h - 2, Math.floor(gy)), fx = gx - i, fy = gy - j
  const k = j * e.w + i
  return (grid[k] * (1 - fx) + grid[k + 1] * fx) * (1 - fy) + (grid[k + e.w] * (1 - fx) + grid[k + e.w + 1] * fx) * fy
}

/** Draw a grid-sized canvas over the map area, aligned to its elevation raster. */
export function putGridImage(ctx: CanvasRenderingContext2D, e: Elevation, p: Proj, c: HTMLCanvasElement) {
  const ax = p.x(e.x0), sx = p.x(e.x0 + e.step) - ax
  const ay = p.y(e.y0), sy = p.y(e.y0 - e.step) - ay
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(c, ax - sx / 2, ay - sy / 2, sx * e.w, sy * e.h)
}
