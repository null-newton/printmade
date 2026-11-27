import { observer, sunPosition, toHorizontal } from '../star-map/astro'
import { zoneOffset } from '../star-map/time'

/**
 * Sun altitudes that bound each band, darkest first: astronomical, nautical and
 * civil twilight begin at −18°, −12° and −6°; sunrise/sunset is the upper limb
 * touching the horizon with refraction (−0.833°).
 */
export const LEVELS = [-18, -12, -6, -0.833] as const

export interface DayLight {
  /** day of the year, 0-based */
  index: number
  /** UTC midnight of the calendar date (for formatting) */
  date: number
  /** per level in LEVELS: intervals [from, to] in local clock hours 0–24 with the Sun above that altitude */
  bands: [number, number][][]
  /** sunrise and sunset in local clock hours, or null when the Sun doesn't cross the horizon that day */
  rise: number | null
  set: number | null
  /** hours of daylight (Sun above −0.833°) */
  length: number
  /** UTC offset used for this day's clock, minutes */
  offset: number
  /** Sun's declination at local noon, degrees */
  dec: number
}

const STEP_MIN = 5

/**
 * Daylight and twilight for every day of `year` at a place. Times are local clock
 * hours in `tz`, following daylight saving time when `dst` is true, or the zone's
 * standard time all year otherwise.
 */
export function daylightYear(year: number, lat: number, lon: number, tz: string, dst: boolean): DayLight[] {
  const jan = zoneOffset(tz, Date.UTC(year, 0, 1, 12)), jul = zoneOffset(tz, Date.UTC(year, 6, 1, 12))
  const standard = Math.min(jan, jul)
  const n = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  const samples = (24 * 60) / STEP_MIN
  const days: DayLight[] = []
  const alt = new Float64Array(samples + 1)
  for (let i = 0; i < n; i++) {
    const date = Date.UTC(year, 0, 1 + i)
    const offset = dst ? zoneOffset(tz, date + 12 * 3600000) : standard
    const start = date - offset * 60000
    let dec = 0
    for (let k = 0; k <= samples; k++) {
      const ms = start + k * STEP_MIN * 60000
      const sun = sunPosition(ms)
      if (k === samples / 2) dec = sun.dec
      alt[k] = toHorizontal(observer(ms, lat, lon), sun.ra, sun.dec).alt
    }
    const hour = (k: number) => (k * STEP_MIN) / 60
    const bands = LEVELS.map((level) => {
      const out: [number, number][] = []
      let from: number | null = alt[0] > level ? 0 : null
      for (let k = 1; k <= samples; k++) {
        const a0 = alt[k - 1], a1 = alt[k]
        if ((a0 > level) === (a1 > level)) continue
        const h = hour(k - 1 + (level - a0) / (a1 - a0))
        if (a1 > level) from = h
        else if (from !== null) { out.push([from, h]); from = null }
      }
      if (from !== null) out.push([from, 24])
      return out
    })
    const sunUp = bands[3]
    const length = sunUp.reduce((s, [a, b]) => s + b - a, 0)
    const rise = sunUp.length && sunUp[0][0] > 0 ? sunUp[0][0] : null
    const last = sunUp[sunUp.length - 1]
    const set = last && last[1] < 24 ? last[1] : null
    days.push({ index: i, date, bands, rise, set, length, offset, dec })
  }
  return days
}

export interface YearStats {
  longest: DayLight
  shortest: DayLight
  earliestRise: DayLight | null
  latestSet: DayLight | null
  /** day indexes of the March equinox, June solstice, September equinox and December solstice */
  seasons: number[]
}

export function yearStats(days: DayLight[]): YearStats {
  let longest = days[0], shortest = days[0], earliestRise: DayLight | null = null, latestSet: DayLight | null = null
  for (const d of days) {
    if (d.length > longest.length) longest = d
    if (d.length < shortest.length) shortest = d
    if (d.rise !== null && (!earliestRise || d.rise < earliestRise.rise!)) earliestRise = d
    if (d.set !== null && (!latestSet || d.set > latestSet.set!)) latestSet = d
  }
  // the Sun's declination crosses 0 at the equinoxes and peaks at the solstices
  const seasons: number[] = []
  let maxI = 0, minI = 0
  for (let i = 1; i < days.length; i++) {
    const nearer = Math.abs(days[i - 1].dec) < Math.abs(days[i].dec) ? i - 1 : i
    if (days[i - 1].dec < 0 && days[i].dec >= 0) seasons[0] = nearer
    if (days[i - 1].dec >= 0 && days[i].dec < 0) seasons[2] = nearer
    if (days[i].dec > days[maxI].dec) maxI = i
    if (days[i].dec < days[minI].dec) minI = i
  }
  seasons[1] = maxI; seasons[3] = minI
  return { longest, shortest, earliestRise, latestSet, seasons }
}

/** 7.85 h → "7 h 51 min" (en) / "7 u 51 min" (nl) */
export function formatLength(h: number, lang: 'en' | 'nl') {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60), mm = total % 60
  return `${hh} ${lang === 'nl' ? 'u' : 'h'} ${String(mm).padStart(2, '0')} min`
}

/** 5.483 → "05:29" */
export function formatClock(h: number) {
  const total = Math.round(h * 60) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}
