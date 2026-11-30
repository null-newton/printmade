import { FONTS, rgba } from '../star-map/render'
import { EARTH_R, mercX, mercY, projector, type MapData } from '../map/geo'
import {
  clipToMap, drawCredit, drawFrame, drawLayer, drawMapBorder, drawMarker, drawStreets, drawText, finish, idOf, mapLayout, mix,
  type MapLayout, type MapPalette, type Marker, type Shape,
} from '../map/render'

export interface Home { id: string; place: string; lat: number; lon: number; name: string; label: string }

export interface PlacesOptions {
  homes: Home[]
  layout: 'map' | 'grid'
  /** one map: its background, or one per place in the grid */
  data: MapData | null
  tiles: (MapData | null)[]
  /** grid: ground half-width of each little map, km */
  tileKm: number
  tileShape: 'circle' | 'square'
  connect: 'none' | 'line' | 'arc'
  marker: Marker
  numbers: boolean
  labels: boolean
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string; weight: number
  title: string; subtitle: string; lines: string[]
}

const toLat = (my: number) => (2 * Math.atan(Math.exp(my / EARTH_R)) - Math.PI / 2) * 180 / Math.PI

/** Centre and scale that fit every place into a map area, with room for the labels. */
export function fitHomes(homes: Home[], L: { w: number; h: number }) {
  const xs = homes.map((h) => mercX(h.lon)), ys = homes.map((h) => mercY(h.lat))
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const my = (y0 + y1) / 2, lat = toLat(my), lon = ((x0 + x1) / 2 / EARTH_R) * 180 / Math.PI
  const cos = Math.cos(lat * Math.PI / 180)
  // ground km spanned, padded so pins and labels stay inside; at least 3 km across
  const spanW = Math.max(3, ((x1 - x0) / 1000) * cos * 1.5), spanH = Math.max(3, ((y1 - y0) / 1000) * cos * 1.6)
  const pxPerKm = Math.min(L.w / spanW, L.h / spanH)
  return { lat, lon, pxPerKm, halfW: L.w / 2 / pxPerKm, halfH: L.h / 2 / pxPerKm }
}

/** Grid of `n` cells: columns and rows that keep the little maps as large as possible. */
export function gridShape(n: number) {
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 3
  return { cols, rows: Math.ceil(n / cols) }
}

function label(ctx: CanvasRenderingContext2D, x: number, y: number, name: string, sub: string, L: MapLayout, pal: MapPalette, fontId: string, right: boolean) {
  const f = FONTS[fontId] ?? FONTS.montserrat
  const s = L.unit
  ctx.save()
  ctx.textAlign = right ? 'left' : 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = pal.land
  const dx = right ? s * 24 : -s * 24
  ctx.font = `${f.titleWeight} ${s * 34}px ${f.title}`
  ctx.lineWidth = s * 9
  const n = f.upper ? name.toUpperCase() : name
  ctx.strokeText(n, x + dx, y - s * 2)
  ctx.fillStyle = pal.text
  ctx.fillText(n, x + dx, y - s * 2)
  if (sub) {
    ctx.font = `400 ${s * 19}px ${f.body}`
    ctx.lineWidth = s * 6
    ctx.strokeText(sub, x + dx, y + s * 24)
    ctx.fillStyle = rgba(pal.text, 0.75)
    ctx.fillText(sub, x + dx, y + s * 24)
  }
  ctx.restore()
}

function numberBadge(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, r: number, pal: MapPalette, family: string) {
  ctx.fillStyle = pal.accent
  ctx.strokeStyle = pal.land
  ctx.lineWidth = r * 0.25
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.fill()
  ctx.fillStyle = pal.land
  ctx.font = `600 ${r * 1.15}px ${family}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(n), x, y + r * 0.06)
}

function drawOneMap(ctx: CanvasRenderingContext2D, o: PlacesOptions, L: MapLayout, family: string) {
  const pal = o.palette
  const f = fitHomes(o.homes, L)
  const proj = projector(f.lat, f.lon, L.cx, L.cy, f.pxPerKm)
  const half = Math.max(f.halfW, f.halfH)
  // a country or a continent: roads only as a faint texture under the places
  const faint = half > 40 ? mix(pal.land, pal.minor, 0.4) : pal.minor
  if (o.data) drawStreets(ctx, o.data, proj, { ...pal, road: faint, minor: faint }, L.unit, {
    water: true, green: half < 40, rails: false, buildings: false, paths: half < 3, weight: (half < 40 ? 0.75 : 0.45) * o.weight,
  })
  const pts = o.homes.map((h) => ({ x: proj.x(mercX(h.lon)), y: proj.y(mercY(h.lat)) }))
  if (o.connect !== 'none' && pts.length > 1) {
    ctx.save()
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = Math.max(1, L.unit * 2.6 * o.weight)
    ctx.setLineDash([L.unit * 9, L.unit * 7])
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]
      ctx.moveTo(a.x, a.y)
      if (o.connect === 'line') ctx.lineTo(b.x, b.y)
      else {
        // bow every leg to the same side, a fifth of its length
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y
        ctx.quadraticCurveTo(mx + dy * 0.22, my - dx * 0.22, b.x, b.y)
      }
    }
    ctx.stroke()
    ctx.restore()
  }
  pts.forEach((p, i) => {
    if (o.numbers) numberBadge(ctx, p.x, p.y, i + 1, L.unit * 13, pal, family)
    else drawMarker(ctx, p.x, p.y, L.unit * 30, o.marker === 'none' ? 'dot' : o.marker, pal.accent, pal.land)
  })
  if (o.labels) pts.forEach((p, i) => {
    const h = o.homes[i]
    label(ctx, p.x, p.y, h.name, h.label, L, pal, o.font, p.x < L.x + L.w * 0.62)
  })
}

function drawGrid(ctx: CanvasRenderingContext2D, o: PlacesOptions, L: MapLayout) {
  const pal = o.palette
  const fnt = FONTS[o.font] ?? FONTS.montserrat
  const n = o.homes.length
  const { cols, rows } = gridShape(n)
  const cw = L.w / cols, ch = L.h / rows
  const textH = Math.min(ch * 0.26, cw * 0.3)
  const d = Math.min(cw * 0.84, ch - textH - ch * 0.06)
  const s = d / 1000
  o.homes.forEach((h, i) => {
    const r = Math.floor(i / cols), c = i % cols
    // centre the last, shorter row
    const inRow = r === rows - 1 ? n - r * cols : cols
    const x0 = L.x + (L.w - inRow * cw) / 2 + c * cw
    const cx = x0 + cw / 2, top = L.y + r * ch + (ch - d - textH) / 2, cy = top + d / 2
    ctx.save()
    ctx.beginPath()
    if (o.tileShape === 'circle') ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); else ctx.rect(cx - d / 2, top, d, d)
    ctx.clip()
    ctx.fillStyle = pal.land
    ctx.fillRect(cx - d / 2, top, d, d)
    const proj = projector(h.lat, h.lon, cx, cy, d / 2 / o.tileKm)
    const data = o.tiles[i]
    if (data) drawStreets(ctx, data, proj, pal, s * 1.15, { water: true, green: true, rails: false, buildings: false, paths: o.tileKm < 1.2, weight: o.weight })
    drawMarker(ctx, cx, cy, s * 60, o.marker === 'none' ? 'dot' : o.marker, pal.accent, pal.land)
    ctx.restore()
    ctx.strokeStyle = pal.road
    ctx.lineWidth = Math.max(1, s * 4)
    ctx.beginPath()
    if (o.tileShape === 'circle') ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); else ctx.rect(cx - d / 2, top, d, d)
    ctx.stroke()
    ctx.fillStyle = pal.text
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const name = fnt.upper ? h.name.toUpperCase() : h.name
    let size = textH * 0.34
    ctx.font = `${fnt.titleWeight} ${size}px ${fnt.title}`
    while (size > textH * 0.15 && ctx.measureText(name).width > cw * 0.92) { size *= 0.92; ctx.font = `${fnt.titleWeight} ${size}px ${fnt.title}` }
    ctx.fillText(name, cx, top + d + textH * 0.48)
    if (h.label) {
      ctx.font = `400 ${textH * 0.17}px ${fnt.body}`
      ctx.fillStyle = rgba(pal.text, 0.72)
      ctx.fillText(h.label, cx, top + d + textH * 0.8)
    }
  })
}

export function renderPlaces(canvas: HTMLCanvasElement, width: number, height: number, o: PlacesOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const grid = o.layout === 'grid'
  const L = mapLayout(W, H, grid ? 'rect' : o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([o.homes, o.layout, idOf(o.data), o.tiles.map(idOf), o.tileKm, o.tileShape, o.connect, o.marker, o.numbers, o.labels, o.shape, o.poster, pal, o.font, o.weight])
  drawLayer(ctx, key, W, H, (lc) => {
    if (grid) { drawGrid(lc, o, L); return }
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    if (o.homes.length) drawOneMap(lc, o, L, family)
    lc.restore()
  })
  if (o.border && !grid) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  drawCredit(ctx, L, '© OpenStreetMap contributors', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}
