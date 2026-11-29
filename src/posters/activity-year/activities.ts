import { parseGpx } from '../map/geo'
import { hash128, rng } from '../personal/art'

export type Sport = 'run' | 'ride' | 'walk' | 'other'

/** One activity, reduced to what the poster needs: ~160 points and its figures. */
export interface Activity {
  name: string
  /** ms of the start, or null without timestamps */
  start: number | null
  sport: Sport
  /** metres, seconds, metres */
  distance: number; duration: number | null; gain: number
  /** flat [lat, lon, …] */
  pts: number[]
}

const KEEP = 160

/** Strava and Garmin write the sport in <type>: a word ("running", "cycling") or Strava's number code. */
function sportOf(xml: string, name: string): Sport {
  const type = /<type>\s*([^<]+?)\s*<\/type>/i.exec(xml)?.[1]?.toLowerCase() ?? ''
  // older Strava exports: 1 ride, 9 run, 10 walk, 11 hike
  if (/^\d+$/.test(type)) return ({ 1: 'ride', 9: 'run', 10: 'walk', 11: 'walk' } as Record<string, Sport>)[type] ?? 'other'
  const text = `${type} ${name.toLowerCase()}`
  if (/(run|trail|jog|hardloop)/.test(text)) return 'run'
  if (/(ride|riding|cycl|bike|biking|velo|fiets|\brit\b)/.test(text)) return 'ride'
  if (/(walk|hike|hiking|wandel)/.test(text)) return 'walk'
  return 'other'
}

export function readActivity(xml: string, fileName: string): Activity {
  const track = parseGpx(xml, fileName)
  const n = track.pts.length / 3
  const pts: number[] = []
  const step = Math.max(1, (n - 1) / (KEEP - 1))
  for (let f = 0; f < n; f += step) {
    const i = Math.min(n - 1, Math.round(f)) * 3
    pts.push(Number(track.pts[i].toFixed(5)), Number(track.pts[i + 1].toFixed(5)))
  }
  const li = (n - 1) * 3
  if (pts[pts.length - 2] !== Number(track.pts[li].toFixed(5))) pts.push(Number(track.pts[li].toFixed(5)), Number(track.pts[li + 1].toFixed(5)))
  return {
    name: track.name, start: track.start, sport: sportOf(xml, track.name),
    distance: Math.round(track.distance), duration: track.duration && Math.round(track.duration), gain: Math.round(track.gain), pts,
  }
}

/** A made-up year of runs around a town, so the poster isn't empty before an upload. */
export function demoYear(year: number): Activity[] {
  const r = rng(hash128(`printmade runs ${year}`))
  const out: Activity[] = []
  const home = [51.0543, 3.7174]
  let day = Date.UTC(year, 0, 2, 7)
  while (day < Date.UTC(year, 11, 31)) {
    const km = 4 + r() ** 2 * 18
    // a loop through a few waypoints, following a street grid turned a little: it looks like a real route
    const turn = r() * Math.PI / 2
    const ways = 3 + Math.floor(r() * 5)
    const R = km / 7
    const way: [number, number][] = [[0, 0]]
    const start = r() * Math.PI * 2
    for (let w = 0; w < ways; w++) {
      const a = start + (w / ways) * Math.PI * 1.6 + r() * 0.5
      const rr = R * (0.5 + r())
      way.push([Math.cos(a) * rr + Math.cos(start) * R, Math.sin(a) * rr + Math.sin(start) * R])
    }
    way.push([0, 0])
    // straight-ish legs between the waypoints with a few bends, then rounded corners
    let legs: [number, number][] = []
    for (let w = 0; w < way.length - 1; w++) {
      const [x0, y0] = way[w], [x1, y1] = way[w + 1]
      const bends = 1 + Math.floor(r() * 3)
      for (let k = 0; k < bends; k++) {
        const f = k / bends
        legs.push([x0 + (x1 - x0) * f + (k ? (r() - 0.5) * R * 0.25 : 0), y0 + (y1 - y0) * f + (k ? (r() - 0.5) * R * 0.25 : 0)])
      }
    }
    legs.push([0, 0])
    for (let pass = 0; pass < 2; pass++) {
      const next: [number, number][] = [legs[0]]
      for (let i = 0; i < legs.length - 1; i++) {
        const [ax, ay] = legs[i], [bx, by] = legs[i + 1]
        next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75])
      }
      next.push(legs[legs.length - 1])
      legs = next
    }
    const pts: number[] = []
    for (let i = 0; i < legs.length; i++) {
      const [x, y] = legs[i]
      const rx = x * Math.cos(turn) - y * Math.sin(turn), ry = x * Math.sin(turn) + y * Math.cos(turn)
      pts.push(Number((home[0] + ry / 111.32).toFixed(5)), Number((home[1] + rx / (111.32 * Math.cos(home[0] * Math.PI / 180))).toFixed(5)))
    }
    out.push({ name: '', start: day, sport: 'run', distance: Math.round(km * 1000), duration: Math.round(km * (300 + r() * 60)), gain: Math.round(km * (2 + r() * 8)), pts })
    day += (1 + Math.floor(r() * 4)) * 86400000
  }
  return out
}

export const yearOf = (a: Activity) => (a.start === null ? null : new Date(a.start).getUTCFullYear())
