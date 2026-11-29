import { localSiderealTime } from '../star-map/astro'
import { topocentric } from '../sky-event/ephemeris'
import { PHASE_NAMES } from '../moon-calendar/phases'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI

export interface MoonAt {
  /** lit fraction 0–1 */
  illumination: number
  /** 0 → 1 through the lunation (0 new, 0.5 full) */
  phase: number
  /** position angle of the bright limb, degrees from celestial north through east (Meeus 48.5) */
  brightLimb: number
  /** parallactic angle, degrees: how far celestial north is turned from the zenith at the Moon */
  parallactic: number
  /** altitude / azimuth of the Moon, degrees */
  alt: number
  az: number
  /** Earth–Moon distance in km (topocentric) and apparent diameter in arcminutes */
  diameter: number
  /** days since the last new moon */
  age: number
}

const SYNODIC = 29.530588853

/** The Moon as seen from a place at a UTC instant (Meeus-grade ephemeris). */
export function moonAt(ms: number, lat: number, lon: number): MoonAt {
  const p = topocentric(ms, lat, lon)
  const { sun, moon } = p
  const a = moon.ra * RAD, d = moon.dec * RAD, as = sun.ra * RAD, ds = sun.dec * RAD
  const chi = Math.atan2(Math.cos(ds) * Math.sin(as - a), Math.sin(ds) * Math.cos(d) - Math.cos(ds) * Math.sin(d) * Math.cos(as - a)) * DEG
  const H = (localSiderealTime(ms, lon) - moon.ra) * RAD
  const q = Math.atan2(Math.sin(H), Math.tan(lat * RAD) * Math.cos(d) - Math.sin(d) * Math.cos(H)) * DEG
  const illumination = (1 - Math.cos(p.sep * RAD)) / 2
  // waxing when the Moon is east of the Sun
  const east = ((moon.ra - sun.ra + 540) % 360) - 180 > 0
  const phase = east ? Math.acos(1 - 2 * illumination) / (2 * Math.PI) : 1 - Math.acos(1 - 2 * illumination) / (2 * Math.PI)
  return { illumination, phase, brightLimb: (chi + 360) % 360, parallactic: q, alt: moon.alt, az: moon.az, diameter: moon.radius * 120, age: phase * SYNODIC }
}

/** Dark seas (maria) on the near side, in disc units with lunar north up as seen from the northern hemisphere: x right, y down. */
const MARIA: [number, number, number, number, number][] = [
  // x, y, rx, ry, rotation (deg)
  [-0.33, -0.38, 0.27, 0.21, -10], // Imbrium
  [0.2, -0.38, 0.16, 0.15, 0], // Serenitatis
  [0.33, -0.1, 0.21, 0.17, 20], // Tranquillitatis
  [0.69, -0.29, 0.12, 0.1, 0], // Crisium
  [0.58, 0.13, 0.13, 0.17, 10], // Fecunditatis
  [0.38, 0.32, 0.1, 0.1, 0], // Nectaris
  [-0.14, 0.42, 0.16, 0.12, 0], // Nubium
  [-0.62, -0.04, 0.24, 0.42, 8], // Procellarum
  [-0.48, 0.42, 0.1, 0.1, 0], // Humorum
  [0.02, -0.7, 0.3, 0.055, -4], // Frigoris
  [0.04, -0.06, 0.12, 0.09, 0], // Vaporum / Sinus Medii
]
/** A few bright young craters, with rays for Tycho and Copernicus. */
const CRATERS: [number, number, number, boolean][] = [
  [-0.12, 0.72, 0.035, true], // Tycho
  [-0.3, -0.17, 0.03, true], // Copernicus
  [-0.62, -0.25, 0.022, false], // Aristarchus
  [-0.5, -0.05, 0.02, false], // Kepler
  [0.48, -0.5, 0.02, false], // Posidonius
  [0.75, 0.25, 0.025, false], // Langrenus
]

export interface MoonDrawOptions {
  lit: string
  dark: string
  /** sea colour on the lit part */
  sea: string
  /** draw maria and craters */
  detail: boolean
  glow: boolean
  /** outline of the unlit disc */
  outline: string
}

/**
 * The Moon disc with its lit part. `limb` is the screen direction of the bright
 * limb (radians, canvas angle: 0 = right, π/2 = down); `face` turns the Moon's
 * features (0 = lunar north up).
 */
export function drawMoonDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number, limb: number, face: number, o: MoonDrawOptions) {
  if (o.glow && k > 0.02) {
    const g = ctx.createRadialGradient(x, y, r * 0.95, x, y, r * 1.7)
    g.addColorStop(0, withAlpha(o.lit, 0.2 * k))
    g.addColorStop(1, withAlpha(o.lit, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, Math.PI * 2); ctx.fill()
  }
  // dark side
  ctx.fillStyle = o.dark
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  if (o.detail) features(ctx, x, y, r, face, withAlpha('#000000', 0.25))
  ctx.strokeStyle = o.outline
  ctx.lineWidth = Math.max(1, r * 0.006)
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  if (k < 0.003) return

  const litPath = () => {
    ctx.beginPath()
    if (k > 0.997) { ctx.arc(x, y, r, 0, Math.PI * 2); return }
    ctx.save(); ctx.translate(x, y); ctx.rotate(limb)
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false)
    if (k >= 0.5) ctx.ellipse(0, 0, r * (2 * k - 1), r, 0, Math.PI / 2, (3 * Math.PI) / 2, false)
    else ctx.ellipse(0, 0, r * (1 - 2 * k), r, 0, Math.PI / 2, -Math.PI / 2, true)
    ctx.closePath()
    ctx.restore()
  }
  ctx.save()
  litPath()
  ctx.fillStyle = o.lit
  ctx.fill()
  if (o.detail) {
    litPath(); ctx.clip()
    features(ctx, x, y, r, face, o.sea)
  }
  ctx.restore()
}

function features(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, face: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(face)
  ctx.fillStyle = color
  // each sea is the union of a few overlapping blobs (one path, filled once), so its edge is
  // irregular; a second, smaller set darkens the cores
  for (const [pass, alpha] of [[0, 0.75], [1, 0.16]] as const) {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    MARIA.forEach(([mx, my, rx, ry, rot], i) => {
      let seed = (i + 1) * 9301
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
      for (let b = 0; b < 6; b++) {
        const a = rand() * Math.PI * 2, d = b === 0 ? 0 : 0.3 + rand() * 0.4
        const s = (b === 0 ? 0.85 : 0.45 + rand() * 0.3) * (pass ? 0.55 : 1)
        const bx = (mx + Math.cos(a) * d * rx) * r, by = (my + Math.sin(a) * d * ry) * r
        const ang = (rot + rand() * 40 - 20) * RAD
        ctx.moveTo(bx + Math.cos(ang) * s * rx * r, by + Math.sin(ang) * s * rx * r)
        ctx.ellipse(bx, by, s * rx * r, s * ry * r, ang, 0, Math.PI * 2)
      }
    })
    ctx.fill('nonzero')
  }
  ctx.globalAlpha = 0.55
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, r * 0.004)
  for (const [cx, cy, cr, rays] of CRATERS) {
    ctx.beginPath(); ctx.arc(cx * r, cy * r, cr * r, 0, Math.PI * 2); ctx.stroke()
    if (!rays) continue
    ctx.globalAlpha = 0.18
    ctx.beginPath()
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + cx * 7
      const l = (0.12 + ((i * 37) % 10) / 40) * r
      ctx.moveTo(cx * r + Math.cos(a) * cr * r * 1.4, cy * r + Math.sin(a) * cr * r * 1.4)
      ctx.lineTo(cx * r + Math.cos(a) * l, cy * r + Math.sin(a) * l)
    }
    ctx.stroke()
    ctx.globalAlpha = 0.55
  }
  ctx.restore()
}

/** Accepts #rgb/#rrggbb and returns rgba(). */
export function withAlpha(hex: string, a: number) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** Position angle (degrees, from up toward the left on screen) → canvas angle. */
export const paToCanvas = (pa: number) => Math.atan2(-Math.cos(pa * RAD), -Math.sin(pa * RAD))

/** Name of the phase for a lit fraction and lunation phase (principal names within ±1 % of the moment). */
export function moonPhaseName(m: Pick<MoonAt, 'phase' | 'illumination'>, lang: 'en' | 'nl') {
  const n = PHASE_NAMES[lang]
  if (m.illumination < 0.01) return n[0]
  if (m.illumination > 0.99) return n[4]
  if (Math.abs(m.illumination - 0.5) < 0.02) return m.phase < 0.5 ? n[2] : n[6]
  const waxing = m.phase < 0.5
  if (m.illumination < 0.5) return waxing ? n[1] : n[7]
  return waxing ? n[3] : n[5]
}

