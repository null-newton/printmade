import { julianDay, localSiderealTime, planetEclipticLongitude } from '../star-map/astro'
import { moonGeo, sunGeo } from '../sky-event/ephemeris'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI
const norm360 = (d: number) => ((d % 360) + 360) % 360

export const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const
export type BodyName = (typeof BODIES)[number]

export const BODY_GLYPH: Record<BodyName, string> = {
  Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆',
}
export const BODY_NAME: Record<BodyName, { en: string; nl: string }> = {
  Sun: { en: 'Sun', nl: 'Zon' }, Moon: { en: 'Moon', nl: 'Maan' }, Mercury: { en: 'Mercury', nl: 'Mercurius' }, Venus: { en: 'Venus', nl: 'Venus' },
  Mars: { en: 'Mars', nl: 'Mars' }, Jupiter: { en: 'Jupiter', nl: 'Jupiter' }, Saturn: { en: 'Saturn', nl: 'Saturnus' },
  Uranus: { en: 'Uranus', nl: 'Uranus' }, Neptune: { en: 'Neptune', nl: 'Neptunus' },
}
/** ♈ … ♓ */
export const SIGN_GLYPH = Array.from({ length: 12 }, (_, i) => String.fromCodePoint(0x2648 + i))
export const SIGN_NAME = {
  en: ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'],
  nl: ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen'],
}
/** fire, earth, air, water, repeating from Aries */
export const ELEMENT_OF_SIGN = (i: number) => i % 4

export interface Placement { name: BodyName; lon: number; retrograde: boolean }

export interface Aspect { a: BodyName; b: BodyName; kind: 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition'; orb: number }

export interface Chart {
  bodies: Placement[]
  /** ascendant and midheaven (degrees of ecliptic longitude); null when the birth time isn't known */
  asc: number | null
  mc: number | null
  aspects: Aspect[]
}

/** TT − UT, roughly (seconds), enough for chart positions. */
const deltaT = (ms: number) => { const y = 1970 + ms / 31557600000; return y < 2000 ? 63.8 - 0.53 * (2000 - y) : 63.8 + 0.2 * (y - 2000) }
const centuries = (ms: number) => (julianDay(ms + deltaT(ms) * 1000) - 2451545) / 36525

function longitude(name: BodyName, ms: number): number {
  if (name === 'Sun') return sunGeo(centuries(ms)).lon
  if (name === 'Moon') return moonGeo(centuries(ms)).lon
  return planetEclipticLongitude(name, ms)
}

const ASPECTS: [Aspect['kind'], number, number][] = [
  ['conjunction', 0, 8], ['sextile', 60, 4], ['square', 90, 6], ['trine', 120, 7], ['opposition', 180, 8],
]

/** Positions of the Sun, Moon and planets in the zodiac at a UTC instant; with a place, also the ascendant and midheaven. */
export function chartAt(ms: number, place: { lat: number; lon: number } | null): Chart {
  const bodies = BODIES.map((name) => {
    const lon = longitude(name, ms)
    const later = longitude(name, ms + 3600000 * 6)
    return { name, lon, retrograde: name !== 'Sun' && name !== 'Moon' && ((later - lon + 540) % 360) - 180 < 0 }
  })
  let asc: number | null = null, mc: number | null = null
  if (place) {
    const T = centuries(ms)
    const eps = (23.4392911 - 0.0130042 * T) * RAD
    const th = localSiderealTime(ms, place.lon) * RAD
    mc = norm360(Math.atan2(Math.sin(th), Math.cos(th) * Math.cos(eps)) * DEG)
    asc = norm360(Math.atan2(Math.cos(th), -(Math.sin(th) * Math.cos(eps) + Math.tan(place.lat * RAD) * Math.sin(eps))) * DEG)
  }
  const aspects: Aspect[] = []
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const d = Math.abs(((bodies[i].lon - bodies[j].lon + 540) % 360) - 180)
      for (const [kind, angle, orb] of ASPECTS) {
        if (Math.abs(d - angle) <= orb) { aspects.push({ a: bodies[i].name, b: bodies[j].name, kind, orb: Math.abs(d - angle) }); break }
      }
    }
  }
  return { bodies, asc, mc, aspects }
}

export const signOf = (lon: number) => Math.floor(norm360(lon) / 30)
/** 84.6 → "24°36′" within its sign */
export function degreeInSign(lon: number) {
  const v = norm360(lon) % 30
  const d = Math.floor(v), m = Math.floor((v - d) * 60)
  return `${d}°${String(m).padStart(2, '0')}′`
}
