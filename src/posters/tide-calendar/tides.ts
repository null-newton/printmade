import { julianDay } from '../star-map/astro'

/**
 * Tide prediction from the astronomy alone: the main harmonic constituents with
 * their astronomical arguments and nodal corrections (Doodson / Schureman), at the
 * relative strengths of the equilibrium tide. What the sea does locally can't be
 * computed from the sky, so each place is set with two numbers:
 *
 * - `lag`: hours between the Moon's pull and high water here, found from one high
 *   tide the user copies from a local tide table (see `calibrate`);
 * - `age`: days by which spring tides trail full and new moon (about 1–2 days on
 *   most coasts);
 * plus the tide type, which sets how strong the once-a-day constituents are.
 *
 * Good for a calendar on the wall (times usually within half an hour of the
 * official tables on semidiurnal coasts), not for navigation.
 */

const RAD = Math.PI / 180
const norm360 = (d: number) => ((d % 360) + 360) % 360

export type TideType = 'semidiurnal' | 'mixed' | 'diurnal'
const DIURNAL: Record<TideType, number> = { semidiurnal: 0.12, mixed: 0.7, diurnal: 3 }

interface Constituent {
  /** species: 1 diurnal, 2 semidiurnal */
  k: 1 | 2
  /** equilibrium amplitude relative to M2 */
  amp: number
  /** Doodson multipliers of T (mean solar hour angle + 180°), s, h, p, and a phase constant */
  d: [number, number, number, number, number]
  /** nodal corrections f(N), u(N) */
  node: (N: number) => [number, number]
}

const C: Record<string, Constituent> = {
  M2: { k: 2, amp: 1, d: [2, -2, 2, 0, 0], node: (N) => [1 - 0.037 * Math.cos(N), -2.1 * Math.sin(N)] },
  S2: { k: 2, amp: 0.465, d: [2, 0, 0, 0, 0], node: () => [1, 0] },
  N2: { k: 2, amp: 0.192, d: [2, -3, 2, 1, 0], node: (N) => [1 - 0.037 * Math.cos(N), -2.1 * Math.sin(N)] },
  K2: { k: 2, amp: 0.127, d: [2, 0, 2, 0, 0], node: (N) => [1.024 + 0.286 * Math.cos(N), -17.7 * Math.sin(N)] },
  K1: { k: 1, amp: 0.584, d: [1, 0, 1, 0, 90], node: (N) => [1.006 + 0.115 * Math.cos(N), -8.9 * Math.sin(N)] },
  O1: { k: 1, amp: 0.415, d: [1, -2, 1, 0, -90], node: (N) => [1.009 + 0.187 * Math.cos(N), 10.8 * Math.sin(N)] },
  P1: { k: 1, amp: 0.193, d: [1, 0, -1, 0, -90], node: () => [1, 0] },
}
/** speeds in degrees per hour */
const SPEED: Record<string, number> = { M2: 28.9841042, S2: 30, N2: 28.4397295, K2: 30.0821373, K1: 15.0410686, O1: 13.9430356, P1: 14.9589314 }

export interface TideSite {
  lag: number
  age: number
  type: TideType
  /** fitted from several reference tides: S2 and N2 relative to M2, strength and lag (hours) of the daily tide */
  s2?: number
  n2?: number
  diurnal?: number
  diurnalLag?: number
}

/** Precomputed amplitudes and phases for a site; `height(ms)` is then a cheap sum of cosines. */
export function tideModel(site: TideSite) {
  const names = Object.keys(C)
  const d = site.diurnal ?? DIURNAL[site.type]
  const amp = names.map((n) => n === 'S2' && site.s2 !== undefined ? site.s2
    : n === 'K2' && site.s2 !== undefined ? site.s2 * 0.273
    : n === 'N2' && site.n2 !== undefined ? site.n2
    : C[n].amp * (C[n].k === 1 ? d : 1))
  // Greenwich phase lag of each constituent: the same time lag for all, plus the age of the tide
  // between the lunar and the solar parts of each species
  const g = names.map((n) => {
    const ref = C[n].k === 2 ? SPEED.M2 : SPEED.M2 / 2
    const lag = C[n].k === 2 ? site.lag : site.diurnalLag ?? site.lag
    return SPEED[n] * lag + (SPEED[n] - ref) * site.age * 24
  })
  let nodeCache = { year: NaN, f: [] as number[], u: [] as number[] }
  return function height(ms: number) {
    const T = (julianDay(ms) - 2451545) / 36525
    const year = Math.floor(T * 100)
    if (year !== nodeCache.year) {
      const N = (125.0445 - 1934.1363 * T) * RAD
      const fu = names.map((n) => C[n].node(N))
      nodeCache = { year, f: fu.map((x) => x[0]), u: fu.map((x) => x[1]) }
    }
    const hours = ms / 3600000
    const Tm = 180 + 15 * hours // mean solar hour angle at Greenwich, +180°
    const s = 218.3165 + 481267.8813 * T, h = 280.4661 + 36000.7698 * T, p = 83.3535 + 4069.0137 * T
    let sum = 0
    for (let i = 0; i < names.length; i++) {
      const [a, b, c, d, e] = C[names[i]].d
      const V = a * Tm + b * s + c * h + d * p + e
      sum += nodeCache.f[i] * amp[i] * Math.cos(norm360(V + nodeCache.u[i] - g[i]) * RAD)
    }
    return sum
  }
}

export interface Extreme { at: number; h: number; high: boolean }

const STEP = 10 * 60000

/** High and low waters between two instants. */
export function extremes(height: (ms: number) => number, from: number, to: number): Extreme[] {
  const out: Extreme[] = []
  let a = height(from - STEP), b = height(from)
  for (let t = from; t < to; t += STEP) {
    const c = height(t + STEP)
    if ((b > a && b >= c) || (b < a && b <= c)) {
      // parabola through the three samples
      const den = a - 2 * b + c
      const off = den ? (0.5 * (a - c)) / den : 0
      out.push({ at: t + off * STEP, h: b - 0.25 * (a - c) * off, high: b > a })
    }
    a = b; b = c
  }
  return out
}

/** The lag (hours) that puts a high water at `refMs`, starting from a site's other settings. */
export function calibrate(site: TideSite, refMs: number): number {
  let lag = site.lag
  for (let k = 0; k < 4; k++) {
    const hw = extremes(tideModel({ ...site, lag }), refMs - 8 * 3600000, refMs + 8 * 3600000).filter((e) => e.high)
    if (!hw.length) break
    const near = hw.reduce((x, y) => (Math.abs(y.at - refMs) < Math.abs(x.at - refMs) ? y : x))
    const shift = (refMs - near.at) / 3600000
    lag += shift
    if (Math.abs(shift) < 1 / 120) break
  }
  // keep it within one M2 period so the numbers stay small
  const period = 360 / SPEED.M2
  return ((lag % period) + period) % period
}

/** Mean timing error (minutes) of the predicted high waters against reference times. */
function misfit(site: TideSite, refs: number[]): number {
  const h = tideModel(site)
  const hw = extremes(h, refs[0] - 8 * 3600000, refs[refs.length - 1] + 8 * 3600000).filter((e) => e.high).map((e) => e.at)
  if (!hw.length) return Infinity
  let sum = 0, j = 0
  for (const t of refs) {
    while (j < hw.length - 1 && Math.abs(hw[j + 1] - t) <= Math.abs(hw[j] - t)) j++
    const e = (hw[j] - t) / 60000
    sum += Math.min(e * e, 180 * 180)
  }
  return Math.sqrt(sum / refs.length)
}

/**
 * Fit a site to reference high waters. With one tide only the timing is set; with
 * a few days of them (ideally two weeks, springs and neaps) the spring/neap
 * strength, the age of the tide and the daily inequality are fitted too.
 */
export function fitSite(type: TideType, refs: number[]): { site: TideSite; error: number } {
  const sorted = [...refs].sort((a, b) => a - b)
  let site: TideSite = { lag: 0, age: 1.5, type }
  site.lag = calibrate(site, sorted[0])
  const spanDays = (sorted[sorted.length - 1] - sorted[0]) / 86400000
  if (sorted.length < 4 || spanDays < 2) return { site, error: sorted.length > 1 ? misfit(site, sorted) : 0 }
  site = { ...site, s2: C.S2.amp, n2: C.N2.amp, diurnal: DIURNAL[type], diurnalLag: site.lag }
  const keys: [keyof TideSite, number, number, number][] = [
    // key, initial step, min, max
    ['lag', 0.5, -50, 50], ['s2', 0.1, 0.02, 0.8], ['age', 0.5, -1, 4], ['n2', 0.08, 0, 0.5],
  ]
  if (type !== 'semidiurnal' || spanDays >= 3) keys.push(['diurnal', 0.1, 0, 4], ['diurnalLag', 1, -50, 50])
  let best = misfit(site, sorted)
  let step = 1
  for (let round = 0; round < 6; round++) {
    for (const [key, s0, lo, hi] of keys) {
      for (const dir of [1, -1]) {
        for (let k = 0; k < 6; k++) {
          const v = (site[key] as number) + dir * s0 * step
          if (v < lo || v > hi) break
          const trial = { ...site, [key]: v }
          const m = misfit(trial, sorted)
          if (m < best) { best = m; site = trial } else break
        }
      }
    }
    step /= 2
  }
  return { site, error: best }
}
