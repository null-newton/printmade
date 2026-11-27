// Sun and Moon precise enough for eclipses (Meeus, "Astronomical Algorithms",
// ch. 25 and the main terms of ch. 47: the Moon to ~10″), eclipse search and
// local circumstances, and the annual meteor showers.
//
// Positions here are referred to the equinox of date (eclipses only compare the
// Sun with the Moon, and alt/az use sidereal time of date). The star map is
// J2000; `toJ2000` converts for drawing on it.

import { julianDay, localSiderealTime, observer, sunPosition, toHorizontal } from '../star-map/astro'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI
const norm360 = (d: number) => ((d % 360) + 360) % 360
const EARTH_KM = 6378.14
const AU_KM = 149597870.7
const SUN_KM = 696000
const MOON_KM = 1737.4

/** TT − UT in seconds; a smooth fit good to a few seconds for 1950–2050. */
function deltaT(ms: number) {
  const y = 1970 + ms / 31557600000
  if (y < 2000) return 63.8 - 0.53 * (2000 - y) // ≈ 32 s in 1950 … 64 s in 2000
  return 63.8 + 0.2 * (y - 2000)
}
/** Julian centuries (TT) since J2000 for a UTC instant. */
const centuries = (ms: number) => (julianDay(ms + deltaT(ms) * 1000) - 2451545) / 36525

// D, M, M', F multipliers; Σl (1e-6 °), Σr (1e-3 km)
const MOON_LR: [number, number, number, number, number, number][] = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968], [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149], [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733], [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0], [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210], [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824], [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403], [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056], [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884],
  [0, 1, 2, 0, -2120, 5751], [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0], [3, 0, -1, 0, -892, 3258],
  [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897], [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354],
  [2, 1, -2, 0, 691, 0], [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0], [0, 0, 2, -2, -381, -4421],
  [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0], [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0],
  [0, 2, 1, 0, -323, 1165], [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
]
// D, M, M', F multipliers; Σb (1e-6 °)
const MOON_B: [number, number, number, number, number][] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475], [0, 1, 1, -1, -1410],
  [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107], [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
]

/** Geocentric Moon: ecliptic longitude/latitude of date (°) and distance (km). */
export function moonGeo(T: number) {
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T
  const D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * RAD
  const M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * RAD
  const Mp = (134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * RAD
  const F = (93.272095 + 483202.0175233 * T - 0.0036539 * T * T) * RAD
  const A1 = (119.75 + 131.849 * T) * RAD, A2 = (53.09 + 479264.29 * T) * RAD, A3 = (313.45 + 481266.484 * T) * RAD
  const E = 1 - 0.002516 * T - 0.0000074 * T * T
  const ecc = (m: number) => (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E)
  let sl = 0, sr = 0, sb = 0
  for (const [d, m, mp, f, l, r] of MOON_LR) {
    const arg = d * D + m * M + mp * Mp + f * F, e = ecc(m)
    sl += l * e * Math.sin(arg); sr += r * e * Math.cos(arg)
  }
  for (const [d, m, mp, f, b] of MOON_B) sb += b * ecc(m) * Math.sin(d * D + m * M + mp * Mp + f * F)
  const LpR = Lp * RAD
  sl += 3958 * Math.sin(A1) + 1962 * Math.sin(LpR - F) + 318 * Math.sin(A2)
  sb += -2235 * Math.sin(LpR) + 382 * Math.sin(A3) + 175 * Math.sin(A1 - F) + 175 * Math.sin(A1 + F) + 127 * Math.sin(LpR - Mp) - 115 * Math.sin(LpR + Mp)
  return { lon: norm360(Lp + sl / 1e6), lat: sb / 1e6, dist: 385000.56 + sr / 1000 }
}

/** Geocentric Sun: apparent ecliptic longitude of date (°, nutation left out as for the Moon) and distance (AU). */
export function sunGeo(T: number) {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)
  const e = 0.016708634 - 0.000042037 * T
  const v = M + C * RAD
  return { lon: norm360(L0 + C - 0.00569), dist: (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(v)) }
}

type Vec = [number, number, number]
const obliquity = (T: number) => (23.4392911 - 0.0130042 * T) * RAD
function eclVec(lon: number, lat: number, r: number, eps: number): Vec {
  const l = lon * RAD, b = lat * RAD
  const x = r * Math.cos(b) * Math.cos(l), y = r * Math.cos(b) * Math.sin(l), z = r * Math.sin(b)
  return [x, y * Math.cos(eps) - z * Math.sin(eps), y * Math.sin(eps) + z * Math.cos(eps)]
}
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const len = (a: Vec) => Math.hypot(a[0], a[1], a[2])
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const angle = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b))))) * DEG
const radec = (v: Vec) => ({ ra: norm360(Math.atan2(v[1], v[0]) * DEG), dec: Math.asin(v[2] / len(v)) * DEG })

/** Geocentric equatorial vectors (km, equinox of date) of the Sun and Moon. */
function geoVectors(ms: number) {
  const T = centuries(ms), eps = obliquity(T)
  const m = moonGeo(T), s = sunGeo(T)
  return { T, moon: eclVec(m.lon, m.lat, m.dist, eps), sun: eclVec(s.lon, 0, s.dist * AU_KM, eps) }
}

/** Equatorial coordinates of date → J2000 (precession in RA/Dec, first order; fine for drawing). */
export function toJ2000(ra: number, dec: number, T: number) {
  const m = (1.2812323 * T) * RAD, n = (0.5567530 * T) * RAD
  const a = ra * RAD, d = dec * RAD
  // reverse the precession: subtract the of-date shift
  const da = m + n * Math.sin(a) * Math.tan(d), dd = n * Math.cos(a)
  return { ra: norm360(ra - da * DEG), dec: dec - dd * DEG }
}

export interface Topo {
  sun: { alt: number; az: number; ra: number; dec: number; radius: number }
  moon: { alt: number; az: number; ra: number; dec: number; radius: number }
  /** angular distance between the centres, degrees */
  sep: number
}

/** The Sun and the Moon as seen from a place on the Earth's surface (parallax included). */
export function topocentric(ms: number, lat: number, lon: number): Topo {
  const { moon, sun } = geoVectors(ms)
  const th = localSiderealTime(ms, lon) * RAD, ph = lat * RAD
  const obs: Vec = [EARTH_KM * Math.cos(ph) * Math.cos(th), EARTH_KM * Math.cos(ph) * Math.sin(th), EARTH_KM * Math.sin(ph)]
  const m = sub(moon, obs), s = sub(sun, obs)
  const o = observer(ms, lat, lon)
  const mq = radec(m), sq = radec(s)
  return {
    sun: { ...sq, ...toHorizontal(o, sq.ra, sq.dec), radius: Math.asin(SUN_KM / len(s)) * DEG },
    moon: { ...mq, ...toHorizontal(o, mq.ra, mq.dec), radius: Math.asin(MOON_KM / len(m)) * DEG },
    sep: angle(m, s),
  }
}

/** Fraction of the Sun's disc area covered by the Moon. */
export function obscuration(sep: number, rs: number, rm: number) {
  if (sep >= rs + rm) return 0
  if (sep <= Math.abs(rm - rs)) return rm >= rs ? 1 : (rm * rm) / (rs * rs)
  const a = Math.acos((sep * sep + rs * rs - rm * rm) / (2 * sep * rs))
  const b = Math.acos((sep * sep + rm * rm - rs * rs) / (2 * sep * rm))
  const area = rs * rs * (a - Math.sin(2 * a) / 2) + rm * rm * (b - Math.sin(2 * b) / 2)
  return area / (Math.PI * rs * rs)
}

// ---------- lunations ----------

const elongation = (ms: number) => { const T = centuries(ms); return norm360(moonGeo(T).lon - sunGeo(T).lon) }

/** New (target 0) or full (180) moons between two instants. */
function lunations(from: number, to: number, target: 0 | 180): number[] {
  const out: number[] = []
  const f = (ms: number) => ((elongation(ms) - target + 540) % 360) - 180 // −180..180, crosses 0 upwards at the event
  const DAY = 86400000
  let prev = f(from)
  for (let t = from + DAY; t <= to; t += DAY) {
    const cur = f(t)
    if (prev < 0 && cur >= 0 && cur - prev < 90) {
      let a = t - DAY, b = t
      for (let k = 0; k < 30; k++) { const mid = (a + b) / 2; if (f(mid) < 0) a = mid; else b = mid }
      out.push((a + b) / 2)
    }
    prev = cur
  }
  return out
}

// ---------- eclipses ----------

export type SolarKind = 'total' | 'annular' | 'partial'
export type LunarKind = 'total' | 'partial' | 'penumbral'

export interface Eclipse {
  id: string
  body: 'solar' | 'lunar'
  /** global type of the eclipse */
  kind: SolarKind | LunarKind
  /** greatest eclipse (geocentric), UTC ms */
  peak: number
}

/** Global search for every eclipse between two years (inclusive), sorted by date. */
export function findEclipses(fromYear: number, toYear: number): Eclipse[] {
  const from = Date.UTC(fromYear, 0, 1) - 2 * 86400000, to = Date.UTC(toYear + 1, 0, 1)
  const out: Eclipse[] = []
  for (const nm of lunations(from, to, 0)) {
    if (Math.abs(moonGeo(centuries(nm)).lat) > 1.6) continue
    // closest approach of the shadow axis to the Earth's centre (gamma, Earth radii)
    let best = { t: nm, p: Infinity, z: 0, lv: 0 }
    for (let dt = -4 * 3600000; dt <= 4 * 3600000; dt += 120000) {
      const { moon, sun } = geoVectors(nm + dt)
      const ms = sub(moon, sun), d = ms.map((x) => x / len(ms)) as Vec
      const along = -dot(moon, d)
      const perp = len([moon[0] + along * d[0], moon[1] + along * d[1], moon[2] + along * d[2]])
      if (perp < best.p) best = { t: nm + dt, p: perp, z: along, lv: (len(ms) * MOON_KM) / (SUN_KM - MOON_KM) }
    }
    const gamma = best.p / EARTH_KM
    if (gamma > 1.55) continue
    let kind: SolarKind = 'partial'
    if (gamma < 1) {
      // distance from the Moon to the surface point on the axis vs the length of the umbra cone
      const s = best.z - Math.sqrt(Math.max(0, EARTH_KM ** 2 - best.p ** 2))
      kind = best.lv > s ? 'total' : 'annular'
    }
    out.push({ id: `solar-${Math.round(best.t / 60000)}`, body: 'solar', kind, peak: best.t })
  }
  for (const fm of lunations(from, to, 180)) {
    if (Math.abs(moonGeo(centuries(fm)).lat) > 1.7) continue
    let best = { t: fm, m: -Infinity, kind: null as LunarKind | null }
    for (let dt = -4 * 3600000; dt <= 4 * 3600000; dt += 120000) {
      const c = lunarCircumstances(fm + dt)
      if (c.penumbralMag > best.m) best = { t: fm + dt, m: c.penumbralMag, kind: c.kind }
    }
    if (best.kind) out.push({ id: `lunar-${Math.round(best.t / 60000)}`, body: 'lunar', kind: best.kind, peak: best.t })
  }
  return out.filter((e) => e.peak >= Date.UTC(fromYear, 0, 1)).sort((a, b) => a.peak - b.peak)
}

/** Geocentric lunar eclipse geometry at an instant (Danjon's 1.02 enlargement of the shadow). */
export function lunarCircumstances(ms: number) {
  const { moon, sun } = geoVectors(ms)
  const dm = len(moon), ds = len(sun)
  const pm = Math.asin(EARTH_KM / dm) * DEG, ps = Math.asin(EARTH_KM / ds) * DEG, ss = Math.asin(SUN_KM / ds) * DEG
  const sm = Math.asin(MOON_KM / dm) * DEG
  const umbra = 1.02 * (pm + ps - ss), penumbra = 1.02 * (pm + ps + ss)
  const anti: Vec = [-sun[0], -sun[1], -sun[2]]
  const sep = angle(moon, anti)
  const umbralMag = (umbra + sm - sep) / (2 * sm)
  const penumbralMag = (penumbra + sm - sep) / (2 * sm)
  const kind: LunarKind | null = umbralMag >= 1 ? 'total' : umbralMag > 0 ? 'partial' : penumbralMag > 0 ? 'penumbral' : null
  const shadow = radec(anti)
  return { sep, umbra, penumbra, moonRadius: sm, umbralMag, penumbralMag, kind, shadow, moon: radec(moon) }
}

export interface LocalEclipse {
  /** start and end of the eclipse anywhere in the sky here (UTC ms); for lunar eclipses the penumbral or umbral phase */
  start: number
  end: number
  /** greatest eclipse from here */
  max: number
  /** best moment to show: greatest eclipse while the body is above the horizon (or `max` if it never is) */
  best: number
  /** Sun covered (solar, 0–1) or umbral magnitude (lunar) at `best` */
  amount: number
  /** local type */
  kind: SolarKind | LunarKind
  /** altitude of the Sun / Moon at `best`, degrees */
  alt: number
  visible: boolean
}

/** What a solar or lunar eclipse looks like from one place. Null if no phase of it happens here. */
export function localEclipse(e: Eclipse, lat: number, lon: number): LocalEclipse | null {
  const STEP = 60000
  type S = { t: number; amount: number; alt: number; kind: SolarKind | LunarKind | null }
  const samples: S[] = []
  for (let dt = -4 * 3600000; dt <= 4 * 3600000; dt += STEP) {
    const t = e.peak + dt
    if (e.body === 'solar') {
      const p = topocentric(t, lat, lon)
      const ob = obscuration(p.sep, p.sun.radius, p.moon.radius)
      const kind: SolarKind | null = ob <= 0 ? null : p.sep <= Math.abs(p.moon.radius - p.sun.radius) ? (p.moon.radius >= p.sun.radius ? 'total' : 'annular') : 'partial'
      samples.push({ t, amount: ob, alt: p.sun.alt, kind })
    } else {
      const c = lunarCircumstances(t)
      const o = observer(t, lat, lon)
      samples.push({ t, amount: c.kind === 'penumbral' ? Math.max(0, c.penumbralMag) * 1e-3 : Math.max(0, c.umbralMag), alt: toHorizontal(o, c.moon.ra, c.moon.dec).alt, kind: c.kind })
    }
  }
  const on = samples.filter((s) => s.kind)
  if (!on.length) return null
  const rank = (k: S['kind']) => (k === 'total' ? 3 : k === 'annular' ? 2 : k === 'partial' ? 1 : 0)
  const max = on.reduce((a, b) => (b.amount > a.amount ? b : a))
  const up = on.filter((s) => s.alt > (e.body === 'solar' ? -0.8 : 0))
  // solar: the deepest eclipse while the Sun is up; lunar: the deepest, but preferring the Moon a few
  // degrees above the horizon over the very moment it rises or sets
  const score = (s: S) => (e.body === 'solar' ? s.amount : s.amount * (0.35 + 0.65 * Math.min(1, Math.max(0, s.alt) / 10)))
  const best = up.length ? up.reduce((a, b) => (score(b) > score(a) ? b : a)) : max
  const kind = (up.length ? up : on).reduce((a, b) => (rank(b.kind) > rank(a.kind) ? b : a)).kind!
  return {
    start: on[0].t, end: on[on.length - 1].t, max: max.t, best: best.t,
    amount: e.body === 'lunar' && best.kind === 'penumbral' ? lunarCircumstances(best.t).penumbralMag : best.amount,
    kind, alt: best.alt, visible: up.length > 0,
  }
}

// ---------- meteor showers ----------

export interface Shower {
  id: string
  name: { en: string; nl: string }
  /** solar longitude (J2000) of the peak, degrees */
  peakLon: number
  /** radiant at the peak, J2000 degrees */
  ra: number
  dec: number
  /** zenithal hourly rate at the peak */
  zhr: number
  /** e-folding half-width of the activity around the peak, days */
  width: number
  parent: string
}

/** The major annual showers (IMO working list). */
export const SHOWERS: Shower[] = [
  { id: 'quadrantids', name: { en: 'Quadrantids', nl: 'Quadrantiden' }, peakLon: 283.15, ra: 230, dec: 49, zhr: 110, width: 0.4, parent: '2003 EH1' },
  { id: 'lyrids', name: { en: 'Lyrids', nl: 'Lyriden' }, peakLon: 32.32, ra: 271, dec: 34, zhr: 18, width: 0.8, parent: 'C/1861 G1 Thatcher' },
  { id: 'eta-aquariids', name: { en: 'Eta Aquariids', nl: 'Eta-Aquariden' }, peakLon: 45.5, ra: 338, dec: -1, zhr: 50, width: 3, parent: '1P/Halley' },
  { id: 'delta-aquariids', name: { en: 'Southern Delta Aquariids', nl: 'Zuidelijke Delta-Aquariden' }, peakLon: 127, ra: 340, dec: -16, zhr: 25, width: 4, parent: '96P/Machholz' },
  { id: 'perseids', name: { en: 'Perseids', nl: 'Perseïden' }, peakLon: 140, ra: 48, dec: 58, zhr: 100, width: 1.5, parent: '109P/Swift–Tuttle' },
  { id: 'draconids', name: { en: 'Draconids', nl: 'Draconiden' }, peakLon: 195.4, ra: 262, dec: 54, zhr: 10, width: 0.5, parent: '21P/Giacobini–Zinner' },
  { id: 'orionids', name: { en: 'Orionids', nl: 'Orioniden' }, peakLon: 208, ra: 95, dec: 16, zhr: 20, width: 2, parent: '1P/Halley' },
  { id: 'leonids', name: { en: 'Leonids', nl: 'Leoniden' }, peakLon: 235.27, ra: 152, dec: 22, zhr: 15, width: 1, parent: '55P/Tempel–Tuttle' },
  { id: 'geminids', name: { en: 'Geminids', nl: 'Geminiden' }, peakLon: 262.2, ra: 112, dec: 33, zhr: 150, width: 1, parent: '3200 Phaethon' },
  { id: 'ursids', name: { en: 'Ursids', nl: 'Ursiden' }, peakLon: 270.7, ra: 217, dec: 76, zhr: 10, width: 0.5, parent: '8P/Tuttle' },
]

/** The instant in `year` when the Sun reaches a J2000 ecliptic longitude. */
export function solarLongitudeTime(year: number, lonJ2000: number) {
  const sunLon = (ms: number) => { const T = centuries(ms); return sunGeo(T).lon - 1.3970 * T }
  let t = Date.UTC(year, 0, 1) + (norm360(lonJ2000 - sunLon(Date.UTC(year, 0, 1))) / 0.98565) * 86400000
  for (let k = 0; k < 4; k++) t += ((((lonJ2000 - sunLon(t)) % 360) + 540) % 360 - 180) / 0.98565 * 86400000
  return t
}

export interface ShowerNight {
  peak: number
  /** best moment to watch from here: radiant high, sky dark, near the peak */
  best: number
  /** darkest-sky window used (UTC ms) */
  from: number
  to: number
  /** radiant altitude at `best`, degrees */
  radiantAlt: number
  /** expected meteors per hour at `best` under a dark sky */
  rate: number
  /** Moon's lit fraction at `best` (0–1) */
  moonLit: number
  moonAlt: number
}

/** The best night (and hour) to watch a shower from a place in a given year. */
export function showerNight(s: Shower, year: number, lat: number, lon: number, moon: (ms: number) => { ra: number; dec: number; illumination: number }): ShowerNight {
  const peak = solarLongitudeTime(year, s.peakLon)
  const STEP = 10 * 60000
  let best = { t: peak, score: -Infinity, alt: 0, dark: -90 }
  for (const darkness of [-12, -6, 0]) {
    for (let t = peak - 20 * 3600000; t <= peak + 20 * 3600000; t += STEP) {
      const o = observer(t, lat, lon)
      const sun = sunPosition(t)
      if (toHorizontal(o, sun.ra, sun.dec).alt > darkness) continue
      const alt = toHorizontal(o, s.ra, s.dec).alt
      const score = Math.sin(Math.max(0, alt) * RAD) * Math.exp(-Math.abs(t - peak) / (s.width * 86400000))
      if (score > best.score) best = { t, score, alt, dark: darkness }
    }
    if (best.score > 0) break
  }
  // the dark window around the chosen moment
  const dark = (t: number) => { const o = observer(t, lat, lon); const sun = sunPosition(t); return toHorizontal(o, sun.ra, sun.dec).alt <= best.dark }
  let from = best.t, to = best.t
  while (from > best.t - 14 * 3600000 && dark(from - STEP)) from -= STEP
  while (to < best.t + 14 * 3600000 && dark(to + STEP)) to += STEP
  const m = moon(best.t)
  const o = observer(best.t, lat, lon)
  return {
    peak, best: best.t, from, to, radiantAlt: best.alt,
    rate: Math.round(s.zhr * Math.sin(Math.max(0, best.alt) * RAD) * Math.exp(-Math.abs(best.t - peak) / (s.width * 86400000))),
    moonLit: m.illumination, moonAlt: toHorizontal(o, m.ra, m.dec).alt,
  }
}
