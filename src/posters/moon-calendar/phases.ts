import { moonPhase } from '../star-map/astro'
import { zonedToUtc } from '../star-map/time'

/** Principal phases: 0 new, 1 first quarter, 2 full, 3 last quarter. */
export type Principal = 0 | 1 | 2 | 3

export interface DayPhase {
  /** 1-based day of the month */
  day: number
  /** ISO weekday 1 (Mon) … 7 (Sun) */
  weekday: number
  /** 0 → 1 through the lunation, at the moment the disc is drawn for */
  phase: number
  illumination: number
  /** Set when a principal phase happens during this local day; the disc is then drawn for that exact instant. */
  principal?: Principal
  /** UTC instant of the principal phase */
  at?: number
}

const pad = (n: number) => String(n).padStart(2, '0')
export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** Instant when the phase reaches `target` (0, .25, .5, .75) between a and b, which must bracket it. */
function solve(a: number, b: number, target: number): number {
  const off = (ms: number) => (moonPhase(ms).phase - target + 1.5) % 1 - 0.5 // signed distance, −0.5…0.5
  for (let i = 0; i < 30 && b - a > 30_000; i++) {
    const m = (a + b) / 2
    if (off(m) < 0) a = m
    else b = m
  }
  return (a + b) / 2
}

/** Moon phase for every local day of a month (month 1–12) in `tz`; ordinary days are shown at local noon. */
export function monthPhases(year: number, month: number, tz: string): DayPhase[] {
  const n = daysInMonth(year, month)
  const starts: number[] = []
  for (let d = 1; d <= n + 1; d++) {
    const y = d > n ? (month === 12 ? year + 1 : year) : year
    const m = d > n ? (month === 12 ? 1 : month + 1) : month
    starts.push(zonedToUtc(`${y}-${pad(m)}-${pad(d > n ? 1 : d)}T00:00`, tz))
  }
  const phases = starts.map((ms) => moonPhase(ms).phase)
  const out: DayPhase[] = []
  for (let d = 1; d <= n; d++) {
    const p0 = phases[d - 1], p1 = phases[d]
    const span = (p1 - p0 + 1) % 1
    const weekday = ((new Date(Date.UTC(year, month - 1, d)).getUTCDay() + 6) % 7) + 1
    let principal: Principal | undefined
    for (let q = 0; q < 4; q++) if ((q / 4 - p0 + 1) % 1 < span) principal = q as Principal
    if (principal !== undefined) {
      const at = solve(starts[d - 1], starts[d], principal / 4)
      out.push({ day: d, weekday, phase: principal / 4, illumination: [0, 0.5, 1, 0.5][principal], principal, at })
    } else {
      const noon = zonedToUtc(`${year}-${pad(month)}-${pad(d)}T12:00`, tz)
      out.push({ day: d, weekday, ...moonPhase(noon) })
    }
  }
  return out
}

export const PHASE_NAMES = {
  en: ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'],
  nl: ['Nieuwe maan', 'Wassende sikkel', 'Eerste kwartier', 'Wassende maan', 'Volle maan', 'Afnemende maan', 'Laatste kwartier', 'Afnemende sikkel'],
}

/** Name of a day's phase: a principal name only on the day it happens, otherwise the phase in between. */
export function phaseName(d: Pick<DayPhase, 'phase' | 'principal'>, lang: 'en' | 'nl'): string {
  const names = PHASE_NAMES[lang]
  if (d.principal !== undefined) return names[d.principal * 2]
  return names[Math.floor(d.phase * 4) * 2 + 1]
}
