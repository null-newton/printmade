// Turning what people paste into a place: plus codes, coordinates (decimal or
// degrees-minutes-seconds), Google/Apple/OSM map links, and free-text addresses.
//
// Services (all keyless, called only when the person searches):
// - Open-Meteo geocoding: towns and cities, with their time zone
// - Nominatim (OpenStreetMap): street addresses; at most one request per second
// - Photon (komoot, OpenStreetMap): fuzzy addresses and places
// - Open-Meteo forecast: the time zone at a coordinate

export interface PlaceResult {
  id: string
  name: string
  /** region, country, or the address */
  detail: string
  lat: number
  lon: number
  /** IANA zone when the source knows it; otherwise looked up when picked */
  tz?: string
}

// ---------- plus codes (Open Location Code) ----------

const OLC = '23456789CFGHJMPQRVWX'
const PAIR_RES = [20, 1, 0.05, 0.0025, 0.000125]

/** "8FVC9G8F+6X", or a short code with a town: "53JR+7M Pecatu, Bali". */
const PLUS_RE = /^\s*([23456789CFGHJMPQRVWX]{2,8}0*\+[23456789CFGHJMPQRVWX]{0,7})(?:\s*,?\s*(.*))?$/i

export function parsePlusCode(text: string): { code: string; full: boolean; locality: string } | null {
  const m = PLUS_RE.exec(text)
  if (!m) return null
  const code = m[1].toUpperCase()
  const sep = code.indexOf('+')
  if (sep % 2 === 1 || sep > 8) return null
  return { code, full: sep === 8, locality: (m[2] ?? '').trim() }
}

/** Centre of a full plus code. */
export function decodePlusCode(code: string): { lat: number; lon: number } {
  const digits = code.replace('+', '').replace(/0+$/, '').toUpperCase()
  let lat = -90, lon = -180, latRes = 20, lonRes = 20
  for (let i = 0; i < Math.min(10, digits.length); i += 2) {
    latRes = PAIR_RES[i / 2]; lonRes = latRes
    lat += OLC.indexOf(digits[i]) * latRes
    if (i + 1 < digits.length) lon += OLC.indexOf(digits[i + 1]) * lonRes
  }
  // characters after the 10th refine a 4 × 5 grid (rows of latitude, columns of longitude)
  for (let i = 10; i < digits.length; i++) {
    latRes /= 5; lonRes /= 4
    const d = OLC.indexOf(digits[i])
    lat += Math.floor(d / 4) * latRes
    lon += (d % 4) * lonRes
  }
  return { lat: lat + latRes / 2, lon: lon + lonRes / 2 }
}

function encodePairs(lat: number, lon: number): string {
  let la = Math.min(89.999999, Math.max(-90, lat)) + 90, lo = ((((lon + 180) % 360) + 360) % 360)
  let out = ''
  for (const res of PAIR_RES) {
    const a = Math.floor(la / res), b = Math.floor(lo / res)
    out += OLC[a] + OLC[b]
    la -= a * res; lo -= b * res
  }
  return out.slice(0, 8) + '+' + out.slice(8)
}

/** A short code ("53JR+7M") is completed with the leading digits of the nearest matching area to a reference point. */
export function recoverPlusCode(short: string, refLat: number, refLon: number): { lat: number; lon: number } {
  const sep = short.indexOf('+')
  const pad = 8 - sep
  const res = 20 ** (2 - pad / 2)
  const half = res / 2
  const p = decodePlusCode(encodePairs(refLat, refLon).slice(0, pad) + short)
  let { lat, lon } = p
  if (refLat + half < lat && lat - res >= -90) lat -= res
  else if (refLat - half > lat && lat + res <= 90) lat += res
  if (refLon + half < lon) lon -= res
  else if (refLon - half > lon) lon += res
  return { lat, lon: ((((lon + 180) % 360) + 360) % 360) - 180 }
}

// ---------- coordinates and map links ----------

const valid = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180

/**
 * Coordinates in the forms people paste:
 * "-8.8187, 115.0885" · "8.8187° S, 115.0885° E" · "8°49'07.3"S 115°05'18.6"E" ·
 * Google Maps / Apple Maps / OpenStreetMap links.
 */
export function parseCoordinates(text: string): { lat: number; lon: number } | null {
  const t = text.trim()
  // links: …/@-8.81,115.08,17z · …!3d-8.81!4d115.08 · ?q=-8.81,115.08 · ?ll= · #map=17/-8.81/115.08
  const link = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(t)
    ?? /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(t)
    ?? /[?&](?:q|ll|query|center|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i.exec(t)
    ?? /#map=\d+(?:\.\d+)?\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(t)
  if (link) { const lat = Number(link[1]), lon = Number(link[2]); return valid(lat, lon) ? { lat, lon } : null }
  if (/^https?:\/\//i.test(t)) return null

  // degrees (with optional minutes/seconds) and a hemisphere letter on each part
  const parts = [...t.matchAll(/([NSEWO])?\s*(\d+(?:[.,]\d+)?)\s*[°º˚d]\s*(?:(\d+(?:[.,]\d+)?)\s*['′’m]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:["″”]|''|s)\s*)?([NSEWO])?/gi)]
    .filter((m) => m[0].trim())
  if (parts.length === 2) {
    const val = (m: RegExpMatchArray) => {
      const n = (s?: string) => (s ? Number(s.replace(',', '.')) : 0)
      const v = n(m[2]) + n(m[3]) / 60 + n(m[4]) / 3600
      const hemi = (m[1] ?? m[5] ?? '').toUpperCase()
      return { v: hemi === 'S' || hemi === 'W' ? -v : v, hemi }
    }
    const a = val(parts[0]), b = val(parts[1])
    const swap = a.hemi === 'E' || a.hemi === 'W' || a.hemi === 'O'
    const lat = swap ? b.v : a.v, lon = swap ? a.v : b.v
    if (valid(lat, lon)) return { lat, lon }
  }

  // two plain decimal numbers, with optional hemisphere letters
  const dec = /^\s*([NS])?\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;/\s]\s*([EWO])?\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWO])?\s*$/i.exec(t)
  if (dec) {
    let lat = Number(dec[2]), lon = Number(dec[5])
    if (/s/i.test(dec[1] ?? dec[3] ?? '')) lat = -Math.abs(lat)
    if (/w/i.test(dec[4] ?? dec[6] ?? '')) lon = -Math.abs(lon)
    if (valid(lat, lon)) return { lat, lon }
  }
  // European decimal commas: "50,8467 4,3525" or "50,8467; 4,3525"
  const eu = /^\s*(-?\d{1,2},\d+)\s*[;\s]\s*(-?\d{1,3},\d+)\s*$/.exec(t)
  if (eu) { const lat = Number(eu[1].replace(',', '.')), lon = Number(eu[2].replace(',', '.')); if (valid(lat, lon)) return { lat, lon } }
  return null
}

export function formatCoordinates(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`
}

// ---------- services ----------

/** Time zone at a coordinate (Open-Meteo), or null when it can't be found. */
export async function timezoneAt(lat: number, lon: number): Promise<string | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({ latitude: lat.toFixed(4), longitude: lon.toFixed(4), timezone: 'auto', forecast_days: '1' })}`
    const j = await (await fetch(url)).json()
    return typeof j.timezone === 'string' && j.timezone !== 'GMT' ? j.timezone : null
  } catch { return null }
}

let lastNominatim = 0
/** Nominatim asks for at most one request per second. */
async function nominatim(path: string, params: Record<string, string>) {
  const wait = lastNominatim + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  lastNominatim = Date.now()
  const res = await fetch(`https://nominatim.openstreetmap.org/${path}?${new URLSearchParams({ format: 'jsonv2', ...params })}`)
  if (!res.ok) throw new Error(`nominatim ${res.status}`)
  return res.json()
}

/** Name of the town at a coordinate, for labelling pasted coordinates and plus codes. */
export async function placeNameAt(lat: number, lon: number, lang: string): Promise<{ name: string; detail: string } | null> {
  try {
    const j = await nominatim('reverse', { lat: String(lat), lon: String(lon), zoom: '14', addressdetails: '1', 'accept-language': lang })
    const a = j.address ?? {}
    const name = a.village ?? a.town ?? a.city ?? a.suburb ?? a.municipality ?? a.county ?? a.state
    return name ? { name, detail: [a.state, a.country].filter((x: string | undefined) => x && x !== name).join(', ') } : null
  } catch { return null }
}

export type BoundaryLevel = 'city' | 'region' | 'country'
/** Outline rings ([lon, lat, lon, lat, …], outer rings and holes alike) of the area around a point. */
export interface Boundary { name: string; rings: number[][] }
const BOUNDARY_ZOOM: Record<BoundaryLevel, string> = { city: '10', region: '5', country: '3' }
const boundaries = new Map<string, Promise<Boundary | null>>()

/** The city, region or country containing a point, as a simplified outline (Nominatim). */
export function boundaryAt(lat: number, lon: number, level: BoundaryLevel): Promise<Boundary | null> {
  const key = `${lat.toFixed(4)},${lon.toFixed(4)},${level}`
  let p = boundaries.get(key)
  if (!p) {
    p = (async () => {
      const j = await nominatim('reverse', {
        lat: String(lat), lon: String(lon), zoom: BOUNDARY_ZOOM[level], polygon_geojson: '1',
        polygon_threshold: level === 'city' ? '0.0005' : level === 'region' ? '0.003' : '0.01', 'accept-language': 'en',
      })
      const g = j?.geojson as { type: string; coordinates: unknown } | undefined
      const polys = g?.type === 'Polygon' ? [g.coordinates as number[][][]] : g?.type === 'MultiPolygon' ? g.coordinates as number[][][][] : []
      const rings = polys.flat().map((ring) => ring.flat())
      return rings.length ? { name: j.name ?? '', rings } : null
    })()
    boundaries.set(key, p)
    p.catch(() => boundaries.delete(key))
  }
  return p
}

async function openMeteo(q: string, lang: string): Promise<PlaceResult[]> {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: '6', language: lang, format: 'json' })}`
    const j = await (await fetch(url)).json()
    return (j.results ?? []).map((r: { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number; timezone?: string }) => ({
      id: `om${r.id}`, name: r.name, detail: [r.admin1, r.country].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone,
    }))
  } catch { return [] }
}

async function photon(q: string, lang: string): Promise<PlaceResult[]> {
  try {
    const url = `https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: '6', ...(['en', 'de', 'fr'].includes(lang) ? { lang } : {}) })}`
    const j = await (await fetch(url)).json()
    return (j.features ?? []).map((f: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }, i: number) => {
      const p = f.properties
      const street = p.street ? [p.street, p.housenumber].filter(Boolean).join(' ') : ''
      const name = p.name ?? (street || p.city || p.county || '')
      return {
        id: `ph${p.osm_id ?? i}`, name, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
        detail: [street && street !== name ? street : '', p.city ?? p.town ?? p.village ?? p.county, p.state, p.country].filter((x) => x && x !== name).join(', '),
      }
    }).filter((r: PlaceResult) => r.name)
  } catch { return [] }
}

/**
 * Addresses copied from Google Maps carry administrative parts OpenStreetMap doesn't
 * use ("Kec. Kuta Sel.", "Kabupaten Badung", postcodes). Try the whole address first,
 * then the street with the last parts (region, country), then without the street.
 */
function addressVariants(q: string): string[] {
  const parts = q.split(',').map((s) => s.replace(/\b\d{4,6}\b/g, '').trim()).filter(Boolean)
  const out = [q]
  if (parts.length >= 3) {
    out.push([parts[0], ...parts.slice(-2)].join(', '))
    out.push(parts.slice(1).join(', '))
  }
  return [...new Set(out)]
}

async function nominatimSearch(q: string, lang: string): Promise<PlaceResult[]> {
  for (const v of addressVariants(q).slice(0, 3)) {
    try {
      const j: { place_id: number; lat: string; lon: string; name?: string; display_name: string }[] = await nominatim('search', { q: v, limit: '4', 'accept-language': lang })
      if (j.length) return j.map((r) => {
        const [first, ...rest] = r.display_name.split(', ')
        const parts = (r.name && r.name !== first ? [first, ...rest] : rest).filter((x) => !/^\d{4,6}$/.test(x))
        // a few local parts, always ending with the country
        const detail = [...new Set([...parts.slice(0, Math.min(3, parts.length - 1)), parts[parts.length - 1]])].filter(Boolean).join(', ')
        return { id: `nm${r.place_id}`, name: r.name || first, detail, lat: Number(r.lat), lon: Number(r.lon) }
      })
    } catch { /* try the next form */ }
  }
  return []
}

const looksLikeAddress = (q: string) => /\d/.test(q) || q.split(',').length >= 3 || /\b(jl|jalan|street|st|rue|straat|strasse|straße|via|calle|avenue|ave|road|rd|laan|weg|plein|chaussée)\b\.?/i.test(q)

/** Free-text search: towns from Open-Meteo, addresses and places from OpenStreetMap. */
export async function searchPlaces(q: string, lang: string): Promise<PlaceResult[]> {
  const address = looksLikeAddress(q)
  const [om, ph, nm] = await Promise.all([openMeteo(q.split(',')[0], lang), photon(q, lang), address ? nominatimSearch(q, lang) : Promise.resolve([])])
  const ordered = address ? [...nm, ...ph, ...om] : [...om, ...ph]
  // drop near-duplicates (same place from two services)
  const out: PlaceResult[] = []
  for (const r of ordered) if (!out.some((o) => Math.abs(o.lat - r.lat) < 0.002 && Math.abs(o.lon - r.lon) < 0.003)) out.push(r)
  return out.slice(0, 7)
}

export type Resolved = { kind: 'results'; results: PlaceResult[] } | { kind: 'error'; message: 'shortCodeNeedsTown' | 'shortCodeTownNotFound' }

/** Whatever was typed or pasted → candidate places. Coordinates and plus codes give one exact result. */
export async function resolvePlace(input: string, lang: string): Promise<Resolved> {
  const q = input.trim()
  const coords = parseCoordinates(q)
  if (coords) {
    const named = await placeNameAt(coords.lat, coords.lon, lang)
    return { kind: 'results', results: [{ id: 'coords', name: named?.name ?? formatCoordinates(coords.lat, coords.lon), detail: named ? `${formatCoordinates(coords.lat, coords.lon)} · ${named.detail}` : '', ...coords }] }
  }
  const plus = parsePlusCode(q)
  if (plus) {
    let point: { lat: number; lon: number }
    let town: PlaceResult | undefined
    if (plus.full) point = decodePlusCode(plus.code)
    else {
      if (!plus.locality) return { kind: 'error', message: 'shortCodeNeedsTown' }
      town = (await searchPlaces(plus.locality, lang))[0]
      if (!town) return { kind: 'error', message: 'shortCodeTownNotFound' }
      point = recoverPlusCode(plus.code, town.lat, town.lon)
    }
    const named = town ? null : await placeNameAt(point.lat, point.lon, lang)
    const where = plus.locality || named?.name || ''
    return { kind: 'results', results: [{ id: 'plus', name: where ? where.split(',')[0] : plus.code, detail: [plus.code, where.split(',').slice(1).join(',').trim() || named?.detail].filter(Boolean).join(' · '), ...point }] }
  }
  return { kind: 'results', results: await searchPlaces(q, lang) }
}
