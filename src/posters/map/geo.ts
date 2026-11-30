// Map data for the map posters: OpenStreetMap features via the Overpass API,
// elevation from the open Terrain Tiles (Terrarium encoding) on AWS, and GPX
// tracks. Everything is kept in Web Mercator metres so drawing is a linear map.

const RAD = Math.PI / 180
export const EARTH_R = 6378137
const HALF = Math.PI * EARTH_R

export const mercX = (lon: number) => EARTH_R * lon * RAD
export const mercY = (lat: number) => EARTH_R * Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2))

export interface BBox { s: number; w: number; n: number; e: number }

/** Box of half-width `halfWkm` and half-height `halfHkm` (ground km) around a point. */
export function bboxAround(lat: number, lon: number, halfWkm: number, halfHkm = halfWkm): BBox {
  const dLat = halfHkm / 111.32, dLon = halfWkm / (111.32 * Math.cos(lat * RAD))
  return { s: lat - dLat, n: lat + dLat, w: lon - dLon, e: lon + dLon }
}

/** Mercator metres → pixels: centred on (lat, lon) at (cx, cy), `pxPerKm` ground scale at the centre. */
export function projector(lat: number, lon: number, cx: number, cy: number, pxPerKm: number) {
  // mercator stretches ground distances by 1/cos(lat), so a mercator metre is cos(lat) ground metres
  const k = (pxPerKm / 1000) * Math.cos(lat * RAD)
  const mx0 = mercX(lon), my0 = mercY(lat)
  return { k, x: (mx: number) => cx + (mx - mx0) * k, y: (my: number) => cy - (my - my0) * k }
}

// ---------- OpenStreetMap (OpenFreeMap vector tiles, OpenMapTiles schema) ----------

export type RoadClass = 'motorway' | 'primary' | 'tertiary' | 'street' | 'service' | 'path'
export const ROAD_CLASSES: RoadClass[] = ['path', 'service', 'street', 'tertiary', 'primary', 'motorway']

/** Flat [mx0, my0, mx1, my1, …] in mercator metres. */
type Line = Float64Array
/** Rings of one feature, wound as in the tile (outer clockwise on screen), so they fill with the non-zero rule. */
type Polygon = Line[]

export interface MapData {
  roads: Record<RoadClass, Line[]>
  rails: Line[]
  waterways: Line[]
  /** sea, lakes and rivers */
  water: Polygon[]
  /** the water's edges, without the lines where tiles cut the polygons */
  shores: Line[]
  green: Polygon[]
  buildings: Polygon[]
  /** cable cars, gondolas, chair and drag lifts */
  aerialways: Line[]
  /** runway centre lines with their designators ("09L/27R"), taxiways, and paved areas (aprons, runway polygons) */
  runways: { ref: string; line: Line }[]
  taxiways: Line[]
  aprons: Polygon[]
}

/** How much to show: 'full' every footpath, 'streets' no paths/service roads, 'major' tertiary and up. */
export type Detail = 'full' | 'streets' | 'major'

const ROADS: Record<string, RoadClass> = {
  motorway: 'motorway', trunk: 'motorway', primary: 'primary', secondary: 'primary', tertiary: 'tertiary',
  minor: 'street', busway: 'street', service: 'service', track: 'service', path: 'path',
}
const KEEP: Record<Detail, Set<RoadClass>> = {
  full: new Set(ROAD_CLASSES),
  streets: new Set<RoadClass>(['street', 'tertiary', 'primary', 'motorway']),
  major: new Set<RoadClass>(['tertiary', 'primary', 'motorway']),
}

// --- minimal Mapbox Vector Tile (protobuf) reader

class Pbf {
  pos = 0
  buf: Uint8Array
  constructor(buf: Uint8Array) { this.buf = buf }
  varint(): number {
    let v = 0, shift = 0, b: number
    do { b = this.buf[this.pos++]; v += (b & 0x7f) * 2 ** shift; shift += 7 } while (b & 0x80)
    return v
  }
  /** calls fn(field, wireType) for each field until `end` */
  fields(end: number, fn: (field: number, type: number) => void) {
    while (this.pos < end) {
      const key = this.varint()
      const before = this.pos
      fn(key >> 3, key & 7)
      if (this.pos === before) this.skip(key & 7)
    }
  }
  skip(type: number) {
    if (type === 0) this.varint()
    else if (type === 1) this.pos += 8
    else if (type === 2) { const n = this.varint(); this.pos += n }
    else if (type === 5) this.pos += 4
  }
  string(): string { const n = this.varint(); const s = new TextDecoder().decode(this.buf.subarray(this.pos, this.pos + n)); this.pos += n; return s }
  packed(): number[] { const end = this.varint() + this.pos; const out: number[] = []; while (this.pos < end) out.push(this.varint()); return out }
}

interface TileFeature { type: number; props: Record<string, string | number | boolean>; geom: number[] }

/** Decode the layers we draw; geometry stays as command integers until needed. */
function decodeTile(buf: Uint8Array, wanted: Set<string>): Map<string, { extent: number; features: TileFeature[] }> {
  const p = new Pbf(buf)
  const out = new Map<string, { extent: number; features: TileFeature[] }>()
  p.fields(buf.length, (f, type) => {
    if (f !== 3 || type !== 2) return
    const end = p.varint() + p.pos
    let name = '', extent = 4096
    const keys: string[] = [], values: (string | number | boolean)[] = [], raw: { tags: number[]; type: number; geom: number[] }[] = []
    p.fields(end, (lf) => {
      if (lf === 1) name = p.string()
      else if (lf === 3) keys.push(p.string())
      else if (lf === 5) extent = p.varint()
      else if (lf === 4) {
        const vend = p.varint() + p.pos
        let v: string | number | boolean = ''
        p.fields(vend, (vf) => {
          if (vf === 1) v = p.string()
          else if (vf === 2) { v = new DataView(p.buf.buffer, p.buf.byteOffset + p.pos, 4).getFloat32(0, true); p.pos += 4 }
          else if (vf === 3) { v = new DataView(p.buf.buffer, p.buf.byteOffset + p.pos, 8).getFloat64(0, true); p.pos += 8 }
          else if (vf === 4 || vf === 5) v = p.varint()
          else if (vf === 6) { const z = p.varint(); v = z % 2 ? -(z + 1) / 2 : z / 2 }
          else if (vf === 7) v = p.varint() === 1
        })
        values.push(v)
      } else if (lf === 2) {
        const fend = p.varint() + p.pos
        const feat = { tags: [] as number[], type: 0, geom: [] as number[] }
        p.fields(fend, (ff) => {
          if (ff === 2) feat.tags = p.packed()
          else if (ff === 3) feat.type = p.varint()
          else if (ff === 4) feat.geom = p.packed()
        })
        raw.push(feat)
      }
    })
    if (!wanted.has(name)) return
    out.set(name, {
      extent,
      features: raw.map((r) => {
        const props: Record<string, string | number | boolean> = {}
        for (let i = 0; i < r.tags.length; i += 2) props[keys[r.tags[i]]] = values[r.tags[i + 1]]
        return { type: r.type, props, geom: r.geom }
      }),
    })
  })
  return out
}

/** Command-encoded geometry → parts in mercator metres. */
function parts(geom: number[], toX: (x: number) => number, toY: (y: number) => number): Line[] {
  const out: Line[] = []
  let x = 0, y = 0, cur: number[] = []
  const zz = (n: number) => (n >> 1) ^ -(n & 1)
  for (let i = 0; i < geom.length;) {
    const cmd = geom[i] & 7, count = geom[i] >> 3
    i++
    if (cmd === 7) { if (cur.length) cur.push(cur[0], cur[1]); continue }
    for (let k = 0; k < count; k++) {
      x += zz(geom[i++]); y += zz(geom[i++])
      if (cmd === 1) { if (cur.length > 2) out.push(Float64Array.from(cur)); cur = [] }
      cur.push(toX(x), toY(y))
    }
  }
  if (cur.length > 2) out.push(Float64Array.from(cur))
  return out
}

/** The rings of a polygon cut down to their stretches inside the tile itself: the shore, without the edges where the tile clipped it. */
function shoreParts(geom: number[], extent: number, toX: (x: number) => number, toY: (y: number) => number): Line[] {
  const out: Line[] = []
  let x = 0, y = 0, cur: number[] = [], ring: number[] = []
  const zz = (n: number) => (n >> 1) ^ -(n & 1)
  const inside = (a: number, b: number) => a >= 0 && a <= extent && b >= 0 && b <= extent
  const flush = () => { if (cur.length > 2) out.push(Float64Array.from(cur)); cur = [] }
  const closeRing = () => {
    for (let k = 0; k + 3 < ring.length; k += 2) {
      const ax = ring[k], ay = ring[k + 1], bx = ring[k + 2], by = ring[k + 3]
      // a stretch on the tile's own border (both ends on the same edge) is a cut too
      const onEdge = (ax === bx && (ax <= 0 || ax >= extent)) || (ay === by && (ay <= 0 || ay >= extent))
      if (inside(ax, ay) && inside(bx, by) && !onEdge) {
        if (!cur.length) cur.push(toX(ax), toY(ay))
        cur.push(toX(bx), toY(by))
      } else flush()
    }
    flush()
    ring = []
  }
  for (let i = 0; i < geom.length;) {
    const cmd = geom[i] & 7, count = geom[i] >> 3
    i++
    if (cmd === 7) { if (ring.length) { ring.push(ring[0], ring[1]); closeRing() } continue }
    for (let k = 0; k < count; k++) {
      x += zz(geom[i++]); y += zz(geom[i++])
      if (cmd === 1 && ring.length) closeRing()
      ring.push(x, y)
    }
  }
  if (ring.length) closeRing()
  return out
}

// ---------- caches ----------

/** A Map that forgets its oldest entries past `max` (reads refresh an entry). */
export class Lru<K, V> {
  private m = new Map<K, V>()
  private max: number
  constructor(max: number) { this.max = max }
  get(k: K) { const v = this.m.get(k); if (v !== undefined) { this.m.delete(k); this.m.set(k, v) } return v }
  set(k: K, v: V) { this.m.delete(k); this.m.set(k, v); while (this.m.size > this.max) this.m.delete(this.m.keys().next().value as K) }
  delete(k: K) { this.m.delete(k) }
}

/** Memoise a promise-returning loader; failures are forgotten so they can be retried. */
function memo<V>(cache: Lru<string, Promise<V>>, key: string, load: () => Promise<V>): Promise<V> {
  let p = cache.get(key)
  if (!p) {
    p = load()
    cache.set(key, p)
    p.catch(() => cache.delete(key))
  }
  return p
}

const TILE_STORE = 'printmade-tiles-v1'
let store: Promise<Cache | null> | null = null
const openStore = () => (store ??= (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(TILE_STORE).catch(() => null)))

/** fetch() backed by Cache Storage: map tiles never change, so once loaded they come from disk, also after a reload. */
async function cachedFetch(url: string): Promise<Response> {
  const cache = await openStore()
  const hit = await cache?.match(url)
  if (hit) return hit
  const res = await fetch(url)
  if (cache && res.ok) cache.put(url, res.clone()).catch(() => { /* quota: just don't keep it */ })
  return res
}

// ---------- vector tiles ----------

const TILEJSON_KEY = 'printmade:openfreemap-tiles'
let tileUrl: Promise<string> | null = null
/** The tile URL template (versioned by OpenFreeMap); remembered for a day. */
const tileTemplate = () => (tileUrl ??= (async () => {
  try {
    const saved = JSON.parse(localStorage.getItem(TILEJSON_KEY) ?? 'null') as { url: string; at: number } | null
    if (saved && Date.now() - saved.at < 86400000) return saved.url
  } catch { /* ignore */ }
  const url = (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0] as string
  try { localStorage.setItem(TILEJSON_KEY, JSON.stringify({ url, at: Date.now() })) } catch { /* ignore */ }
  return url
})())

/** One tile's features, already in mercator metres and sorted into what we draw. */
interface TileParts {
  roads: Record<RoadClass, Line[]>
  rails: Line[]
  /** [isRiverOrCanal, line] */
  waterways: [boolean, Line][]
  water: Polygon[]
  shores: Line[]
  green: Polygon[]
  buildings: Polygon[]
  aerialways: Line[]
  runways: { ref: string; line: Line }[]
  taxiways: Line[]
  aprons: Polygon[]
}

const LAYERS = new Set(['transportation', 'water', 'waterway', 'park', 'landcover', 'building', 'aeroway'])
const emptyParts = (): TileParts => ({ roads: { motorway: [], primary: [], tertiary: [], street: [], service: [], path: [] }, rails: [], waterways: [], water: [], shores: [], green: [], buildings: [], aerialways: [], runways: [], taxiways: [], aprons: [] })
const decoded = new Lru<string, Promise<TileParts | null>>(160)

function tileParts(z: number, x: number, y: number): Promise<TileParts | null> {
  const n = 2 ** z, wx = ((x % n) + n) % n
  return memo(decoded, `${z}/${wx}/${y}`, async () => {
    const tpl = await tileTemplate()
    const res = await cachedFetch(tpl.replace('{z}', String(z)).replace('{x}', String(wx)).replace('{y}', String(y)))
    if (res.status === 204 || res.status === 404) return null
    if (!res.ok) throw new Error(`tile ${res.status}`)
    const buf = new Uint8Array(await res.arrayBuffer())
    const size = (2 * HALF) / n
    const out = emptyParts()
    for (const [name, layer] of decodeTile(buf, LAYERS)) {
      // x (not wx): a box crossing the antimeridian keeps its tiles side by side
      const toX = (v: number) => -HALF + (x + v / layer.extent) * size
      const toY = (v: number) => HALF - (y + v / layer.extent) * size
      for (const f of layer.features) {
        const pr = f.props
        if (name === 'transportation') {
          if (f.type !== 2 || pr.brunnel === 'tunnel') continue
          if (pr.class === 'aerialway') { out.aerialways.push(...parts(f.geom, toX, toY)); continue }
          if (pr.class === 'rail' || pr.class === 'transit') { if (pr.subclass !== 'subway') out.rails.push(...parts(f.geom, toX, toY)); continue }
          const cls = ROADS[pr.class as string]
          if (cls) out.roads[cls].push(...parts(f.geom, toX, toY))
        } else if (name === 'waterway') {
          if (f.type === 2 && pr.brunnel !== 'tunnel') for (const l of parts(f.geom, toX, toY)) out.waterways.push([pr.class === 'river' || pr.class === 'canal', l])
        } else if (name === 'aeroway') {
          if (f.type === 2) {
            for (const l of parts(f.geom, toX, toY)) {
              if (pr.class === 'runway') out.runways.push({ ref: String(pr.ref ?? ''), line: l })
              else if (pr.class === 'taxiway') out.taxiways.push(l)
            }
          } else if (f.type === 3 && (pr.class === 'apron' || pr.class === 'runway' || pr.class === 'taxiway')) out.aprons.push(parts(f.geom, toX, toY))
        } else if (f.type === 3) {
          const rings = parts(f.geom, toX, toY)
          if (name === 'water') { if (pr.brunnel !== 'tunnel') { out.water.push(rings); out.shores.push(...shoreParts(f.geom, layer.extent, toX, toY)) } }
          else if (name === 'park') out.green.push(rings)
          else if (name === 'landcover') { if (pr.class === 'wood' || pr.class === 'grass') out.green.push(rings) }
          else if (name === 'building') out.buildings.push(rings)
        }
      }
    }
    return out
  })
}

const mapCache = new Lru<string, Promise<MapData>>(24)

/** Streets, water, green and buildings covering a box, from vector tiles at a zoom suited to its size. */
export function fetchMapData(box: BBox, detail: Detail): Promise<MapData> {
  const id = `${[box.s, box.w, box.n, box.e].map((v) => v.toFixed(5)).join(',')}|${detail}`
  return memo(mapCache, id, () => loadMapData(box, detail))
}

async function loadMapData(box: BBox, detail: Detail): Promise<MapData> {
  const widthKm = (box.e - box.w) * 111.32 * Math.cos(((box.s + box.n) / 2) * RAD)
  let z = Math.max(0, Math.min(14, Math.round(Math.log2((40075 * Math.cos(((box.s + box.n) / 2) * RAD) * 5) / widthKm))))
  let n = 2 ** z
  const tx = (lon: number) => Math.floor(((mercX(lon) + HALF) / (2 * HALF)) * n)
  const ty = (lat: number) => Math.floor(((HALF - mercY(lat)) / (2 * HALF)) * n)
  // a wide box (a continent, the world) would need hundreds of tiles: step down until it is a reasonable number
  while (z > 0 && (tx(box.e) - tx(box.w) + 1) * (Math.min(n - 1, ty(box.s)) - Math.max(0, ty(box.n)) + 1) > 48) n = 2 ** --z
  const jobs: Promise<TileParts | null>[] = []
  for (let y = Math.max(0, ty(box.n)); y <= Math.min(n - 1, ty(box.s)); y++) for (let x = tx(box.w); x <= tx(box.e); x++) jobs.push(tileParts(z, x, y))
  const tiles = await Promise.all(jobs)
  const data: MapData = { ...emptyParts(), waterways: [] }
  const keep = KEEP[detail]
  for (const t of tiles) {
    if (!t) continue
    for (const cls of ROAD_CLASSES) if (keep.has(cls)) for (const l of t.roads[cls]) data.roads[cls].push(l)
    for (const l of t.rails) data.rails.push(l)
    for (const [major, l] of t.waterways) if (detail !== 'major' || major) data.waterways.push(l)
    for (const p of t.water) data.water.push(p)
    for (const l of t.shores) data.shores.push(l)
    for (const p of t.green) data.green.push(p)
    for (const p of t.buildings) data.buildings.push(p)
    for (const l of t.aerialways) data.aerialways.push(l)
    for (const r of t.runways) data.runways.push(r)
    for (const l of t.taxiways) data.taxiways.push(l)
    for (const p of t.aprons) data.aprons.push(p)
  }
  return data
}

// ---------- elevation (Terrain Tiles, Terrarium encoding) ----------

export interface Elevation {
  /** metres, row-major, `w` × `h` samples on a regular mercator grid */
  data: Float32Array
  w: number
  h: number
  /** mercator metres of the grid's top-left sample and the step between samples */
  x0: number
  y0: number
  step: number
  min: number
  max: number
}

const TILE = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
/** decoded tiles: 256 × 256 metres */
const terrainTiles = new Lru<string, Promise<Float32Array>>(200)

function terrainTile(z: number, x: number, y: number): Promise<Float32Array> {
  return memo(terrainTiles, `${z}/${x}/${y}`, async () => {
    const res = await cachedFetch(TILE(z, x, y))
    if (!res.ok) throw new Error(`terrain ${res.status}`)
    const bmp = await createImageBitmap(await res.blob())
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bmp, 0, 0)
    const px = ctx.getImageData(0, 0, 256, 256).data
    const out = new Float32Array(256 * 256)
    for (let i = 0; i < out.length; i++) out[i] = px[4 * i] * 256 + px[4 * i + 1] + px[4 * i + 2] / 256 - 32768
    return out
  })
}

const elevationCache = new Lru<string, Promise<Elevation>>(16)

/** Elevation over a box at roughly `samples` points across its width. */
export function fetchElevation(box: BBox, samples = 520): Promise<Elevation> {
  const id = `${box.s.toFixed(4)},${box.w.toFixed(4)},${box.n.toFixed(4)},${box.e.toFixed(4)}|${samples}`
  return memo(elevationCache, id, () => loadElevation(box, samples))
}

async function loadElevation(box: BBox, samples: number): Promise<Elevation> {
  const mx0 = mercX(box.w), mx1 = mercX(box.e), my0 = mercY(box.n), my1 = mercY(box.s)
  const span = mx1 - mx0
  // zoom where one tile pixel is about one sample, at most 6 × 6 tiles
  let z = Math.max(2, Math.min(14, Math.round(Math.log2((2 * HALF * samples) / (256 * span)))))
  const tilesAt = (zz: number) => {
    const scale = (256 * 2 ** zz) / (2 * HALF)
    return { scale, tx0: Math.floor(((mx0 + HALF) * scale) / 256), tx1: Math.floor(((mx1 + HALF) * scale) / 256), ty0: Math.floor(((HALF - my0) * scale) / 256), ty1: Math.floor(((HALF - my1) * scale) / 256) }
  }
  let tl = tilesAt(z)
  while (z > 2 && (tl.tx1 - tl.tx0 + 1) * (tl.ty1 - tl.ty0 + 1) > 36) tl = tilesAt(--z)
  const n = 2 ** z
  const cols = tl.tx1 - tl.tx0 + 1, rows = tl.ty1 - tl.ty0 + 1
  const tiles: (Float32Array | null)[] = await Promise.all(Array.from({ length: cols * rows }, (_, k) => {
    const tx = tl.tx0 + (k % cols), ty = tl.ty0 + Math.floor(k / cols)
    return ty < 0 || ty >= n ? Promise.resolve(null) : terrainTile(z, ((tx % n) + n) % n, ty)
  }))
  const gx0 = tl.tx0 * 256, gy0 = tl.ty0 * 256, gw = cols * 256, gh = rows * 256
  const raw = (gx: number, gy: number) => {
    gx = Math.min(gw - 1, Math.max(0, gx - gx0)); gy = Math.min(gh - 1, Math.max(0, gy - gy0))
    const t = tiles[(gy >> 8) * cols + (gx >> 8)]
    return t ? t[(gy & 255) * 256 + (gx & 255)] : 0
  }
  // resample onto a regular grid (bilinear between tile pixels)
  const step = span / samples
  const w = samples + 1, h = Math.ceil((my0 - my1) / step) + 1
  const data = new Float32Array(w * h)
  let min = Infinity, max = -Infinity
  for (let j = 0; j < h; j++) {
    const gy = (HALF - (my0 - j * step)) * tl.scale - 0.5
    const y0i = Math.floor(gy), fy = gy - y0i
    for (let i = 0; i < w; i++) {
      const gx = (mx0 + i * step + HALF) * tl.scale - 0.5
      const x0i = Math.floor(gx), fx = gx - x0i
      const v = (raw(x0i, y0i) * (1 - fx) + raw(x0i + 1, y0i) * fx) * (1 - fy) + (raw(x0i, y0i + 1) * (1 - fx) + raw(x0i + 1, y0i + 1) * fx) * fy
      data[j * w + i] = v
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  return { data, w, h, x0: mx0, y0: my0, step, min, max }
}

const smoothed = new WeakMap<Elevation, Map<number, Float32Array>>()

/** Light box blur so contour lines come out smooth instead of following every pixel. Memoised per grid. */
export function smooth(e: Elevation, passes = 2): Float32Array {
  let m = smoothed.get(e)
  if (!m) smoothed.set(e, (m = new Map()))
  let out = m.get(passes)
  if (!out) m.set(passes, (out = blur(e, passes)))
  return out
}

function blur(e: Elevation, passes: number): Float32Array {
  let a = Float32Array.from(e.data)
  const { w, h } = e
  for (let p = 0; p < passes; p++) {
    const b = new Float32Array(a.length)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let s = 0, c = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const x = i + di, y = j + dj
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        s += a[y * w + x]; c++
      }
      b[j * w + i] = s / c
    }
    a = b
  }
  return a
}

/** A round contour interval giving about `target` lines over the elevation range. */
export function niceInterval(range: number, target = 40) {
  const raw = Math.max(1, range / target)
  const mag = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= raw) return m * mag
  return 10 * mag
}

/**
 * Marching squares. Calls `seg` with grid coordinates of every contour segment at
 * each level from `first` in steps of `interval` (levels below `floor` are skipped).
 */
export function contours(grid: Float32Array, w: number, h: number, interval: number, floor: number, seg: (level: number, x0: number, y0: number, x1: number, y1: number) => void) {
  for (let j = 0; j < h - 1; j++) {
    for (let i = 0; i < w - 1; i++) {
      const a = grid[j * w + i], b = grid[j * w + i + 1], c = grid[(j + 1) * w + i + 1], d = grid[(j + 1) * w + i]
      const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d)
      let L = Math.ceil(Math.max(lo, floor) / interval) * interval
      if (L === lo) L += interval
      for (; L < hi; L += interval) {
        const pts: number[] = []
        const edge = (v0: number, v1: number, x0: number, y0: number, x1: number, y1: number) => {
          if ((v0 < L) === (v1 < L)) return
          const t = (L - v0) / (v1 - v0)
          pts.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
        }
        edge(a, b, i, j, i + 1, j)
        edge(b, c, i + 1, j, i + 1, j + 1)
        edge(c, d, i + 1, j + 1, i, j + 1)
        edge(d, a, i, j + 1, i, j)
        if (pts.length === 4) seg(L, pts[0], pts[1], pts[2], pts[3])
        else if (pts.length === 8) {
          // saddle: pair edges by the centre value
          const centre = (a + b + c + d) / 4
          if ((centre < L) === (a < L)) { seg(L, pts[0], pts[1], pts[2], pts[3]); seg(L, pts[4], pts[5], pts[6], pts[7]) }
          else { seg(L, pts[0], pts[1], pts[6], pts[7]); seg(L, pts[2], pts[3], pts[4], pts[5]) }
        }
      }
    }
  }
}

// ---------- GPX ----------

export interface Track {
  name: string
  /** flat [lat, lon, ele, …], ele NaN when missing */
  pts: number[]
  /** metres */
  distance: number
  gain: number
  loss: number
  minEle: number | null
  maxEle: number | null
  /** seconds, or null without timestamps */
  duration: number | null
  /** ms of the first point, or null */
  start: number | null
}

const haversine = (la1: number, lo1: number, la2: number, lo2: number) => {
  const a = Math.sin(((la2 - la1) * RAD) / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2
  return 2 * 6371008 * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** Parse a GPX file (tracks, else routes) into a compact track with its stats. Throws on a file without points. */
export function parseGpx(text: string, fallbackName = ''): Track {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('not xml')
  let nodes = [...doc.getElementsByTagName('trkpt')]
  if (!nodes.length) nodes = [...doc.getElementsByTagName('rtept')]
  const raw = nodes.map((n) => ({
    lat: Number(n.getAttribute('lat')), lon: Number(n.getAttribute('lon')),
    ele: Number(n.getElementsByTagName('ele')[0]?.textContent ?? NaN),
    time: Date.parse(n.getElementsByTagName('time')[0]?.textContent ?? ''),
  })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
  if (raw.length < 2) throw new Error('no points')
  const name = doc.querySelector('trk > name, rte > name, metadata > name')?.textContent?.trim() || fallbackName
  return trackFrom(raw, name)
}

export function trackFrom(raw: { lat: number; lon: number; ele: number; time: number }[], name: string): Track {
  let distance = 0, gain = 0, loss = 0
  let minEle = Infinity, maxEle = -Infinity
  // elevation gain with a 4 m hysteresis, so GPS noise doesn't count as climbing
  let ref = NaN
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i]
    if (i) distance += haversine(raw[i - 1].lat, raw[i - 1].lon, p.lat, p.lon)
    if (Number.isFinite(p.ele)) {
      minEle = Math.min(minEle, p.ele); maxEle = Math.max(maxEle, p.ele)
      if (Number.isNaN(ref)) ref = p.ele
      else if (p.ele - ref >= 4) { gain += p.ele - ref; ref = p.ele }
      else if (ref - p.ele >= 4) { loss += ref - p.ele; ref = p.ele }
    }
  }
  const times = raw.map((p) => p.time).filter(Number.isFinite)
  // keep at most ~2500 points, evenly spread by distance, for storage and drawing
  const keep = Math.max(1, distance / 2500)
  const pts: number[] = []
  let since = Infinity
  for (let i = 0; i < raw.length; i++) {
    if (i) since += haversine(raw[i - 1].lat, raw[i - 1].lon, raw[i].lat, raw[i].lon)
    if (since >= keep || i === raw.length - 1) {
      pts.push(Number(raw[i].lat.toFixed(6)), Number(raw[i].lon.toFixed(6)), Number.isFinite(raw[i].ele) ? Math.round(raw[i].ele * 10) / 10 : NaN)
      since = 0
    }
  }
  return {
    name, pts, distance, gain, loss,
    minEle: Number.isFinite(minEle) ? minEle : null, maxEle: Number.isFinite(maxEle) ? maxEle : null,
    duration: times.length > 1 ? (times[times.length - 1] - times[0]) / 1000 : null,
    start: times.length ? times[0] : null,
  }
}

/** Bounding box of a track, padded by a fraction of its size. */
export function trackBox(t: Track, pad = 0.12): BBox {
  let s = 90, n = -90, w = 180, e = -180
  for (let i = 0; i < t.pts.length; i += 3) { s = Math.min(s, t.pts[i]); n = Math.max(n, t.pts[i]); w = Math.min(w, t.pts[i + 1]); e = Math.max(e, t.pts[i + 1]) }
  const dy = Math.max(0.002, (n - s) * pad), dx = Math.max(0.003, (e - w) * pad)
  return { s: s - dy, n: n + dy, w: w - dx, e: e + dx }
}

/** Ground size of a box in km (width, height). */
export function boxSizeKm(b: BBox) {
  const lat = (b.s + b.n) / 2
  return { w: (b.e - b.w) * 111.32 * Math.cos(lat * RAD), h: (b.n - b.s) * 111.32 }
}
