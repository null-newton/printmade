import { observer, sunPosition, toHorizontal } from '../star-map/astro'
import { zoneOffset } from '../star-map/time'

export interface SkyPoint { alt: number; az: number }

/** UTC offset (minutes) of a zone's standard time in a year: daylight saving time adds to it, so it's the smaller of January and July. */
export const standardOffset = (tz: string, year: number) => Math.min(zoneOffset(tz, Date.UTC(year, 0, 1, 12)), zoneOffset(tz, Date.UTC(year, 6, 1, 12)))

export const sunAt = (ms: number, lat: number, lon: number): SkyPoint => {
  const s = sunPosition(ms)
  return toHorizontal(observer(ms, lat, lon), s.ra, s.dec)
}

/** The Sun at the same standard clock time (hours) on every day of `year`: the analemma. */
export function analemma(year: number, hour: number, lat: number, lon: number, offsetMin: number): SkyPoint[] {
  const n = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  return Array.from({ length: n }, (_, i) => sunAt(Date.UTC(year, 0, 1 + i) + hour * 3600000 - offsetMin * 60000, lat, lon))
}

/** The Sun's path through one day (UTC midnight of the date), sampled every `stepMin` minutes over local standard time 0–24 h. */
export function dayPath(dateUtc: number, lat: number, lon: number, offsetMin: number, stepMin = 6): SkyPoint[] {
  const out: SkyPoint[] = []
  for (let m = 0; m <= 24 * 60; m += stepMin) out.push(sunAt(dateUtc + (m - offsetMin) * 60000, lat, lon))
  return out
}

/** Day indexes (0-based) of the March equinox, June solstice, September equinox and December solstice. */
export function seasonDays(year: number): number[] {
  const n = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  const dec = Array.from({ length: n }, (_, i) => sunPosition(Date.UTC(year, 0, 1 + i, 12)).dec)
  let max = 0, min = 0, mar = 0, sep = 0
  for (let i = 1; i < n; i++) {
    if (dec[i] > dec[max]) max = i
    if (dec[i] < dec[min]) min = i
    if (dec[i - 1] < 0 && dec[i] >= 0) mar = Math.abs(dec[i - 1]) < Math.abs(dec[i]) ? i - 1 : i
    if (dec[i - 1] >= 0 && dec[i] < 0) sep = Math.abs(dec[i - 1]) < Math.abs(dec[i]) ? i - 1 : i
  }
  return [mar, max, sep, min]
}
