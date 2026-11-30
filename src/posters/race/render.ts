import { FONTS } from '../star-map/render'
import { EARTH_R, boxSizeKm, mercX, mercY, projector, trackBox, trackFrom, type Elevation, type MapData, type Track } from '../map/geo'
import {
  clipToMap, drawContours, drawCredit, drawFrame, drawLayer, drawMapBorder, drawRoute, drawStreets, drawText, finish, idOf, mapLayout, mix,
  type MapPalette, type Proj, type Shape,
} from '../map/render'
import COURSES from './courses.json'

export interface Course { id: string; name: string; city: string; country: string; month: number; routed: number; pts: number[] }

/** Built-in courses (scripts/build-map-data.mjs): routed along the streets of each race's published course. */
export const RACES: Course[] = Object.entries(COURSES as Record<string, Omit<Course, 'id'>>).map(([id, c]) => ({ id, ...c }))

export const MARATHON_M = 42195

const tracks = new Map<string, Track>()
export function courseTrack(c: Course): Track {
  let t = tracks.get(c.id)
  if (!t) {
    const raw = []
    for (let i = 0; i < c.pts.length; i += 2) raw.push({ lat: c.pts[i], lon: c.pts[i + 1], ele: NaN, time: NaN })
    tracks.set(c.id, (t = trackFrom(raw, c.name)))
  }
  return t
}

/** Centre and scale that fit a track into a map area. */
export function fitTrack(track: Track, L: { w: number; h: number }) {
  const b = trackBox(track)
  const size = boxSizeKm(b)
  const pxPerKm = Math.min(L.w / size.w, L.h / size.h)
  const my = (mercY(b.n) + mercY(b.s)) / 2
  const lat = (2 * Math.atan(Math.exp(my / EARTH_R)) - Math.PI / 2) * 180 / Math.PI
  return { lat, lon: (b.w + b.e) / 2, pxPerKm, halfW: L.w / 2 / pxPerKm, halfH: L.h / 2 / pxPerKm }
}

export interface RaceOptions {
  track: Track
  /** the race's official length; markers are spread over the drawn line in proportion */
  official: number
  streets: MapData | null; elev: Elevation | null; grid: Float32Array | null
  background: 'contours' | 'streets' | 'plain'
  markers: 'km5' | 'km' | 'mi' | 'none'
  shape: Shape; poster: boolean; frame: boolean; border: boolean
  palette: MapPalette; font: string; routeWidth: number; weight: number; interval: number
  title: string; subtitle: string; lines: string[]
}

/** Points at every `every` metres of the official distance, placed along the drawn line by fraction. */
function markerPoints(t: Track, p: Proj, official: number, every: number) {
  const xy: [number, number][] = []
  for (let i = 0; i < t.pts.length; i += 3) xy.push([p.x(mercX(t.pts[i + 1])), p.y(mercY(t.pts[i]))])
  const cum = [0]
  for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]))
  const total = cum[cum.length - 1]
  const out: { x: number; y: number; n: number }[] = []
  let j = 1
  for (let n = 1; n * every < official - every * 0.25; n++) {
    const at = (n * every / official) * total
    while (j < cum.length - 1 && cum[j] < at) j++
    const f = (at - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1])
    out.push({ x: xy[j - 1][0] + (xy[j][0] - xy[j - 1][0]) * f, y: xy[j - 1][1] + (xy[j][1] - xy[j - 1][1]) * f, n })
  }
  return out
}

export function renderRace(canvas: HTMLCanvasElement, width: number, height: number, o: RaceOptions, watermark?: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = o.palette
  const L = mapLayout(W, H, o.shape, o.poster)
  const font = FONTS[o.font] ?? FONTS.montserrat
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)
  const key = JSON.stringify([idOf(o.track), o.official, idOf(o.streets), idOf(o.elev), o.background, o.markers, o.shape, o.poster, pal, o.font, o.routeWidth, o.weight, o.interval])
  drawLayer(ctx, key, W, H, (lc) => {
    lc.save()
    clipToMap(lc, L)
    lc.fillStyle = pal.land
    lc.fillRect(L.x, L.y, L.w, L.h)
    const f = fitTrack(o.track, L)
    const proj = projector(f.lat, f.lon, L.cx, L.cy, f.pxPerKm)
    if (o.background === 'streets' && o.streets) {
      drawStreets(lc, o.streets, proj, { ...pal, road: mix(pal.land, pal.minor, 0.6), minor: mix(pal.land, pal.minor, 0.4) }, L.unit, { water: true, green: true, rails: false, buildings: false, paths: false, weight: 0.7 * o.weight })
    } else if (o.background === 'contours' && o.elev && o.grid) {
      drawContours(lc, o.elev, proj, pal, L.unit, { interval: o.interval, majorEvery: 5, weight: 0.8 * o.weight, sea: true, hillshade: 0, grid: o.grid })
    }
    drawRoute(lc, o.track, proj, pal, L.unit, o.routeWidth, true)
    if (o.markers !== 'none') {
      const every = o.markers === 'km5' ? 5000 : o.markers === 'km' ? 1000 : 1609.344
      const r = L.unit * (o.markers === 'km5' ? 13 : 9)
      for (const m of markerPoints(o.track, proj, o.official, every)) {
        lc.fillStyle = pal.land
        lc.strokeStyle = pal.road
        lc.lineWidth = L.unit * 2.2
        lc.beginPath(); lc.arc(m.x, m.y, r, 0, Math.PI * 2); lc.fill(); lc.stroke()
        lc.fillStyle = pal.road
        lc.font = `600 ${r * (m.n * (o.markers === 'km5' ? 5 : 1) >= 10 ? 0.95 : 1.15)}px ${font.body}`
        lc.textAlign = 'center'
        lc.textBaseline = 'middle'
        lc.fillText(String(o.markers === 'km5' ? m.n * 5 : m.n), m.x, m.y + r * 0.06)
      }
    }
    lc.restore()
  })
  if (o.border) drawMapBorder(ctx, L, pal.road)
  if (o.frame) drawFrame(ctx, L, pal.text)
  if (o.poster) drawText(ctx, L, o.font, pal, o.title, o.subtitle, o.lines)
  if (o.background !== 'plain') drawCredit(ctx, L, o.background === 'streets' ? '© OpenStreetMap contributors' : 'Elevation: Terrain Tiles (Mapzen, AWS)', pal.text, font.body)
  finish(ctx, W, H, o.font, watermark)
}
