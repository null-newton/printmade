import { bboxAround, mercX, mercY } from '../map/geo'
import { overpass } from '../map/overpass'

/**
 * Neighbourhood, district and village names around a place, from the `place=*`
 * points in OpenStreetMap (asked from Overpass, cached in Cache Storage).
 * Compact form: [[rank, name, lat, lon], …].
 */

/** 0 = biggest (a town), 4 = smallest (a hamlet or a small neighbourhood). */
export type Rank = 0 | 1 | 2 | 3 | 4
const RANK: Record<string, Rank> = { town: 0, borough: 1, suburb: 1, quarter: 2, village: 2, neighbourhood: 3, hamlet: 4, isolated_dwelling: 4 }

export interface PlaceName { name: string; rank: Rank; mx: number; my: number; km: number }

type Compact = [number, string, number, number][]

interface OverpassNode { type: string; lat?: number; lon?: number; tags?: Record<string, string> }

function compact(json: { elements: OverpassNode[] }): Compact {
  const out: Compact = []
  for (const el of json.elements) {
    const name = el.tags?.name, rank = RANK[el.tags?.place ?? '']
    if (el.type !== 'node' || !name || rank === undefined || el.lat === undefined || el.lon === undefined) continue
    out.push([rank, name, Number(el.lat.toFixed(5)), Number(el.lon.toFixed(5))])
  }
  return out
}

/** Names within `radiusKm` east and west (and half as far again north and south, for a portrait sheet) of a point, biggest first, then nearest; one entry per name. */
export function fetchNames(lat: number, lon: number, radiusKm: number): Promise<PlaceName[]> {
  const b = bboxAround(lat, lon, radiusKm, radiusKm * 1.5)
  const bb = [b.s, b.w, b.n, b.e].map((v) => v.toFixed(3)).join(',')
  const q = `[out:json][timeout:40];node["place"~"^(town|borough|suburb|quarter|village|neighbourhood|hamlet|isolated_dwelling)$"]["name"](${bb});out body;`
  const cx = mercX(lon), cy = mercY(lat), k = Math.cos((lat * Math.PI) / 180) / 1000
  return overpass('printmade-names-v1', bb, q, compact, (c: Compact) => {
    const seen = new Set<string>()
    return c
      .map(([rank, name, la, lo]) => {
        const mx = mercX(lo), my = mercY(la)
        return { name, rank: rank as Rank, mx, my, km: Math.hypot(mx - cx, my - cy) * k }
      })
      .sort((a, b) => a.rank - b.rank || a.km - b.km)
      .filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true)))
  })
}
