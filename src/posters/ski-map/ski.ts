import { mercX, mercY, type BBox } from '../map/geo'

/**
 * Ski pistes and lifts from OpenStreetMap. The ready-made resorts are baked into
 * public/data/ski/<id>.json by scripts/build-map-data.mjs; any other place is asked
 * from Overpass (two servers, kept in Cache Storage) in the same compact form:
 * { p: [[difficulty 0–5 | -1, area 0/1, name, lat, lon, …]], l: [[kind 0–2, name, lat, lon, …]] }
 */

export interface Resort { id: string; name: string; country: { en: string; nl: string }; box: BBox }

const c = (en: string, nl = en) => ({ en, nl })
const box = (s: number, w: number, n: number, e: number): BBox => ({ s, w, n, e })

export const RESORTS: Resort[] = [
  { id: 'zermatt', name: 'Zermatt', country: c('Switzerland', 'Zwitserland'), box: box(45.93, 7.65, 46.03, 7.81) },
  { id: 'verbier', name: 'Verbier', country: c('Switzerland', 'Zwitserland'), box: box(46.06, 7.19, 46.13, 7.33) },
  { id: 'st-anton', name: 'St. Anton am Arlberg', country: c('Austria', 'Oostenrijk'), box: box(47.11, 10.12, 47.18, 10.30) },
  { id: 'kitzbuehel', name: 'Kitzbühel', country: c('Austria', 'Oostenrijk'), box: box(47.38, 12.27, 47.47, 12.45) },
  { id: 'val-disere', name: "Val d'Isère & Tignes", country: c('France', 'Frankrijk'), box: box(45.39, 6.86, 45.49, 7.04) },
  { id: 'chamonix', name: 'Chamonix', country: c('France', 'Frankrijk'), box: box(45.88, 6.82, 46.01, 7.00) },
  { id: 'whistler', name: 'Whistler Blackcomb', country: c('Canada'), box: box(50.04, -123.00, 50.12, -122.86) },
  { id: 'vail', name: 'Vail', country: c('Colorado, United States', 'Colorado, Verenigde Staten'), box: box(39.57, -106.42, 39.65, -106.28) },
  { id: 'niseko', name: 'Niseko United', country: c('Hokkaido, Japan'), box: box(42.83, 140.63, 42.89, 140.73) },
]

/** 0 novice, 1 easy, 2 intermediate, 3 advanced, 4 expert, 5 freeride, -1 not given */
export type Difficulty = -1 | 0 | 1 | 2 | 3 | 4 | 5
/** 0 cable car / gondola, 1 chair lift, 2 surface lift */
export type LiftKind = 0 | 1 | 2

export interface Piste { difficulty: Difficulty; area: boolean; name: string; line: Float64Array }
export interface Lift { kind: LiftKind; name: string; line: Float64Array }
export interface SkiArea { pistes: Piste[]; lifts: Lift[] }

type Compact = { p: (number | string)[][]; l: (number | string)[][] }

function toMerc(row: (number | string)[], from: number) {
  const out = new Float64Array(row.length - from)
  for (let i = from, k = 0; i < row.length; i += 2, k += 2) { out[k] = mercX(row[i + 1] as number); out[k + 1] = mercY(row[i] as number) }
  return out
}

function expand(c: Compact): SkiArea {
  return {
    pistes: c.p.map((r) => ({ difficulty: r[0] as Difficulty, area: r[1] === 1, name: r[2] as string, line: toMerc(r, 3) })),
    lifts: c.l.map((r) => ({ kind: r[0] as LiftKind, name: r[1] as string, line: toMerc(r, 2) })),
  }
}

const DIFF: Record<string, Difficulty> = { novice: 0, easy: 1, intermediate: 2, advanced: 3, expert: 4, freeride: 5, extreme: 5 }
const LIFT: Record<string, LiftKind> = { cable_car: 0, gondola: 0, mixed_lift: 0, chair_lift: 1, drag_lift: 2, 't-bar': 2, 'j-bar': 2, platter: 2, rope_tow: 2, magic_carpet: 2 }

interface OverpassWay { type: string; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }

function compact(json: { elements: OverpassWay[] }): Compact {
  const p: Compact['p'] = [], l: Compact['l'] = []
  for (const el of json.elements) {
    if (el.type !== 'way' || !el.geometry) continue
    const t = el.tags ?? {}
    const pts = el.geometry.flatMap((g) => [g.lat, g.lon])
    if (t['piste:type'] === 'downhill') {
      const closed = pts.length > 6 && pts[0] === pts[pts.length - 2] && pts[1] === pts[pts.length - 1]
      p.push([DIFF[t['piste:difficulty']] ?? -1, t.area === 'yes' || closed ? 1 : 0, t['piste:name'] ?? t.name ?? '', ...pts])
    } else if (t.aerialway && t.aerialway in LIFT) l.push([LIFT[t.aerialway], t.name ?? '', ...pts])
  }
  return { p, l }
}

// the main server is often at capacity; the mail.ru mirror answers the same queries
const OVERPASS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']
const STORE = 'printmade-ski-v1'
const memory = new Map<string, Promise<SkiArea>>()

/** A ready-made resort's baked data. */
export function loadResort(id: string): Promise<SkiArea> {
  const key = `resort:${id}`
  let p = memory.get(key)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}data/ski/${id}.json`).then((r) => { if (!r.ok) throw new Error(`ski ${r.status}`); return r.json() }).then(expand)
    memory.set(key, p)
    p.catch(() => memory.delete(key))
  }
  return p
}

/** Pistes and lifts in any box, from Overpass; answers are kept in Cache Storage so a design reloads instantly. */
export function fetchSkiArea(b: BBox): Promise<SkiArea> {
  const bb = [b.s, b.w, b.n, b.e].map((v) => v.toFixed(3)).join(',')
  const key = `box:${bb}`
  let p = memory.get(key)
  if (!p) {
    p = (async () => {
      const cacheUrl = `https://printmade.local/ski/${bb}`
      const cache = typeof caches === 'undefined' ? null : await caches.open(STORE).catch(() => null)
      const hit = await cache?.match(cacheUrl)
      if (hit) return expand(await hit.json())
      const q = `[out:json][timeout:60];(way["piste:type"="downhill"](${bb});way["aerialway"](${bb}););out tags geom;`
      let last: unknown = null
      for (let attempt = 0; attempt < 4; attempt++) {
        const url = OVERPASS[attempt % OVERPASS.length]
        try {
          const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }) })
          if (!res.ok) throw new Error(`overpass ${res.status}`)
          const c = compact(await res.json())
          cache?.put(cacheUrl, new Response(JSON.stringify(c), { headers: { 'content-type': 'application/json' } })).catch(() => { /* quota */ })
          return expand(c)
        } catch (e) { last = e; await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt)) }
      }
      throw last
    })()
    memory.set(key, p)
    p.catch(() => memory.delete(key))
  }
  return p
}
