import { FONTS, rgba } from '../star-map/render'
import { EARTH_R, mercX, mercY, projector, type MapData } from '../map/geo'
import {
  addLine, clipToMap, drawCredit, drawFrame, drawLayer, drawMapBorder, drawStreets, drawText, fillPolygons, finish, idOf, mapLayout, mix,
  type MapLayout, type MapPalette, type Proj, type Shape,
} from '../map/render'

const RAD = Math.PI / 180

export interface End { place: string; lat: number; lon: number; code: string; name: string }

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const s = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(s)))
}

/** Points along the great circle, longitudes unwrapped so the line never jumps across the map. */
export function greatCircle(a: { lat: number; lon: number }, b: { lat: number; lon: number }, n = 160): [number, number][] {
  const v = (p: { lat: number; lon: number }) => [Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD), Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD)]
  const A = v(a), B = v(b)
  const d = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])))
  const out: [number, number][] = []
  let prev = a.lon
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const k1 = d < 1e-9 ? 1 - f : Math.sin((1 - f) * d) / Math.sin(d), k2 = d < 1e-9 ? f : Math.sin(f * d) / Math.sin(d)
    const x = k1 * A[0] + k2 * B[0], y = k1 * A[1] + k2 * B[1], z = k1 * A[2] + k2 * B[2]
    const lat = Math.atan2(z, Math.hypot(x, y)) / RAD
    let lon = Math.atan2(y, x) / RAD
    while (lon - prev > 180) lon -= 360
    while (lon - prev < -180) lon += 360
    prev = lon
    out.push([lat, lon])
  }
  return out
}

const toLat = (my: number) => (2 * Math.atan(Math.exp(my / EARTH_R)) - Math.PI / 2) / RAD

/** Centre and scale that fit the whole flight path into the map area. */
export function fitFlight(a: End, b: End, L: { w: number; h: number }) {
  const pts = greatCircle(a, b, 64)
  const xs = pts.map((p) => mercX(p[1])), ys = pts.map((p) => mercY(p[0]))
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const lat = toLat((y0 + y1) / 2), lon = ((x0 + x1) / 2 / EARTH_R) / RAD
  const cos = Math.cos(lat * RAD)
  const spanW = Math.max(40, ((x1 - x0) / 1000) * cos * 1.45), spanH = Math.max(40, ((y1 - y0) / 1000) * cos * 1.8)
  const pxPerKm = Math.min(L.w / spanW, L.h / spanH)
  return { lat, lon, pxPerKm, halfW: L.w / 2 / pxPerKm, halfH: L.h / 2 / pxPerKm }
}

export interface FlightOptions {
  mode: 'flight' | 'runway'
  from: End; to: End
  /** runway diagram: centre and half-width in km */
  airport: { lat: number; lon: number; radius: number }
  data: MapData | null
  surroundings: boolean
  graticule: boolean
  plane: boolean
  dashed: boolean
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string; weight: number
  title: string; subtitle: string; lines: string[]
}

const noRoads = (d: MapData): MapData => ({ ...d, roads: { motorway: [], primary: [], tertiary: [], street: [], service: [], path: [] }, rails: [] })

function graticule(ctx: CanvasRenderingContext2D, p: Proj, L: MapLayout, pal: MapPalette, halfKm: number) {
  const step = halfKm > 3000 ? 30 : halfKm > 1200 ? 15 : halfKm > 400 ? 10 : 5
  ctx.strokeStyle = rgba(pal.text, 0.14)
  ctx.lineWidth = Math.max(0.5, L.unit * 0.8)
  ctx.beginPath()
  for (let lat = -80; lat <= 80; lat += step) { ctx.moveTo(L.x - 10, p.y(mercY(lat))); ctx.lineTo(L.x + L.w + 10, p.y(mercY(lat))) }
  for (let lon = -540; lon <= 540; lon += step) { const x = p.x(mercX(lon)); if (x < L.x - 10 || x > L.x + L.w + 10) continue; ctx.moveTo(x, L.y - 10); ctx.lineTo(x, L.y + L.h + 10) }
  ctx.stroke()
}

/** A small aeroplane seen from above, nose along `angle`. */
function plane(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, s: number, fill: string, halo: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + Math.PI / 2)
  const p = new Path2D('M0,-10 C1.2,-10 1.5,-8.5 1.5,-7 L1.5,-2 L10,3 L10,5 L1.5,2.5 L1.5,7 L4,9 L4,10.5 L0,9.5 L-4,10.5 L-4,9 L-1.5,7 L-1.5,2.5 L-10,5 L-10,3 L-1.5,-2 L-1.5,-7 C-1.5,-8.5 -1.2,-10 0,-10 Z')
  ctx.scale(s / 10, s / 10)
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.strokeStyle = halo
  ctx.stroke(p)
  ctx.fillStyle = fill
  ctx.fill(p)
  ctx.restore()
}

function endLabel(ctx: CanvasRenderingContext2D, x: number, y: number, e: End, L: MapLayout, pal: MapPalette, fontId: string, below: boolean) {
  const f = FONTS[fontId] ?? FONTS.montserrat
  const s = L.unit
  ctx.save()
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = pal.land
  const dir = below ? 1 : -1
  const big = e.code || e.name
  ctx.font = `${f.titleWeight} ${s * 40}px ${f.title}`
  ctx.textBaseline = below ? 'top' : 'bottom'
  ctx.lineWidth = s * 10
  const y1 = y + dir * s * 20
  ctx.strokeText(big, x, y1); ctx.fillStyle = pal.text; ctx.fillText(big, x, y1)
  if (e.code && e.name) {
    ctx.font = `400 ${s * 17}px ${f.body}`
    ctx.lineWidth = s * 6
    const y2 = y1 + dir * s * 46
    ctx.strokeText(e.name, x, y2); ctx.fillStyle = rgba(pal.text, 0.7); ctx.fillText(e.name, x, y2)
  }
  ctx.restore()
}

function drawFlight(ctx: CanvasRenderingContext2D, o: FlightOptions, L: MapLayout) {
  const pal = o.palette
  const f = fitFlight(o.from, o.to, L)
  const p = projector(f.lat, f.lon, L.cx, L.cy, f.pxPerKm)
  if (o.data) {
    // the base map can repeat sideways when the flight crosses the date line
    for (const shift of [-2 * Math.PI * EARTH_R, 0, 2 * Math.PI * EARTH_R]) {
      const ps: Proj = { k: p.k, x: (mx) => p.x(mx + shift), y: p.y }
      if (ps.x(-Math.PI * EARTH_R) > L.x + L.w || ps.x(Math.PI * EARTH_R) < L.x) continue
      drawStreets(ctx, o.surroundings ? o.data : noRoads(o.data), ps, { ...pal, road: mix(pal.land, pal.minor, 0.45), minor: mix(pal.land, pal.minor, 0.3), green: pal.land }, L.unit,
        { water: true, green: false, rails: false, buildings: false, paths: false, weight: 0.4 * o.weight })
    }
  }
  if (o.graticule) graticule(ctx, p, L, pal, Math.max(f.halfW, f.halfH))
  const pts = greatCircle(o.from, o.to).map(([la, lo]) => [p.x(mercX(lo)), p.y(mercY(la))])
  const path = new Path2D()
  pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
  ctx.lineCap = 'round'
  ctx.strokeStyle = pal.land
  ctx.lineWidth = L.unit * 9 * o.weight
  ctx.stroke(path)
  ctx.strokeStyle = pal.accent
  ctx.lineWidth = L.unit * 4 * o.weight
  if (o.dashed) ctx.setLineDash([L.unit * 12, L.unit * 9])
  ctx.stroke(path)
  ctx.setLineDash([])
  if (o.plane) {
    const m = Math.floor(pts.length / 2), a = pts[m - 2], b = pts[m + 2]
    plane(ctx, pts[m][0], pts[m][1], Math.atan2(b[1] - a[1], b[0] - a[0]), L.unit * 30, pal.accent, pal.land)
  }
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1]
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    ctx.fillStyle = pal.accent; ctx.strokeStyle = pal.land; ctx.lineWidth = L.unit * 4
    ctx.beginPath(); ctx.arc(x, y, L.unit * 11, 0, Math.PI * 2); ctx.stroke(); ctx.fill()
    ctx.fillStyle = pal.land
    ctx.beginPath(); ctx.arc(x, y, L.unit * 4.5, 0, Math.PI * 2); ctx.fill()
  }
  // labels go on the side away from the arc's bulge
  const mid = pts[Math.floor(pts.length / 2)]
  endLabel(ctx, ax, ay, o.from, L, pal, o.font, mid[1] < ay)
  endLabel(ctx, bx, by, o.to, L, pal, o.font, mid[1] < by)
}

/** Runways as thick lines with their numbers at each end, taxiways thin, aprons filled. */
function drawRunways(ctx: CanvasRenderingContext2D, o: FlightOptions, L: MapLayout) {
  const pal = o.palette
  const a = o.airport
  const p = projector(a.lat, a.lon, L.cx, L.cy, L.w / 2 / a.radius)
  const d = o.data
  if (!d) return
  if (o.surroundings) drawStreets(ctx, d, p, { ...pal, road: mix(pal.land, pal.minor, 0.45), minor: mix(pal.land, pal.minor, 0.3) }, L.unit,
    { water: true, green: true, rails: false, buildings: false, paths: false, weight: 0.6 * o.weight })
  const pxPerKm = L.w / 2 / a.radius
  fillPolygons(ctx, d.aprons, p, mix(pal.land, pal.road, 0.16))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = mix(pal.land, pal.road, 0.45)
  ctx.lineWidth = Math.max(0.6, Math.max(L.unit * 2.2, pxPerKm * 0.023) * o.weight)
  ctx.beginPath()
  for (const l of d.taxiways) addLine(ctx, p, l)
  ctx.stroke()
  // a runway may come in several pieces (tile edges): group them by designator
  const groups = new Map<string, Float64Array[]>()
  for (const r of d.runways) { const k = r.ref || `#${groups.size}`; groups.set(k, [...(groups.get(k) ?? []), r.line]) }
  ctx.strokeStyle = pal.road
  ctx.lineCap = 'butt'
  ctx.lineWidth = Math.max(L.unit * 6, pxPerKm * 0.06) * o.weight
  ctx.beginPath()
  for (const ls of groups.values()) for (const l of ls) addLine(ctx, p, l)
  ctx.stroke()
  const f = FONTS[o.font] ?? FONTS.montserrat
  ctx.font = `600 ${L.unit * 20}px ${f.body}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const [ref, ls] of groups) {
    if (ref.startsWith('#')) continue
    // the two endpoints furthest apart
    const ends: [number, number][] = []
    for (const l of ls) ends.push([l[0], l[1]], [l[l.length - 2], l[l.length - 1]])
    let best = -1, A = ends[0], B = ends[0]
    for (const u of ends) for (const v of ends) { const dd = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; if (dd > best) { best = dd; A = u; B = v } }
    const [r1, r2] = ref.split('/').map((s) => s.trim())
    // heading from A to B (map north up); the runway painted at A is the one flown towards B
    const hdg = ((Math.atan2(B[0] - A[0], B[1] - A[1]) / RAD) + 360) % 360
    const near = (r: string | undefined) => { const n = parseInt(r ?? '', 10); return Number.isFinite(n) && Math.abs(((n * 10 - hdg + 540) % 360) - 180) < 90 }
    const [atA, atB] = near(r1) || !r2 ? [r1, r2] : [r2, r1]
    const ax = p.x(A[0]), ay = p.y(A[1]), bx = p.x(B[0]), by = p.y(B[1])
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len
    const off = L.unit * 30
    ctx.lineWidth = L.unit * 6
    ctx.strokeStyle = pal.land
    ctx.fillStyle = pal.text
    for (const [x, y, label] of [[ax - ux * off, ay - uy * off, atA], [bx + ux * off, by + uy * off, atB]] as [number, number, string | undefined][]) {
      if (!label) continue
      ctx.strokeText(label, x, y)
      ctx.fillText(label, x, y)
    }
  }
}

export function renderFlight(canvas: HTMLCanvasElement, width: number, height: number, o: FlightOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const family = (FONTS[o.font] ?? FONTS.montserrat).body
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([o.mode, o.from, o.to, o.airport, idOf(o.data), o.surroundings, o.graticule, o.plane, o.dashed, o.shape, o.poster, pal, o.font, o.weight])
  drawLayer(ctx, key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    if (o.mode === 'flight') drawFlight(lc, o, L); else drawRunways(lc, o, L)
    lc.restore()
  })
  if (o.border) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  if (o.data) drawCredit(ctx, L, '© OpenStreetMap contributors', pal.text, family)
  finish(ctx, W, H, o.font, watermark)
}
