import { observer, toHorizontal } from '../star-map/astro'
import { rgba, spacedText, type Palette, type SkyView } from '../star-map/render'
import { lunarCircumstances, obscuration, topocentric } from './ephemeris'

const RAD = Math.PI / 180
const SUN = '#ffcf6e'
const MOON = '#ece6d6'
const COPPER = '#8f3418'

/** One view of an eclipse: the body and what covers it, as offsets in the local alt/az frame (degrees). */
export interface EclipseFrame {
  alt: number
  az: number
  /** radius of the Sun (solar) or Moon (lunar) */
  bodyR: number
  /** centre of the Moon (solar) or Earth's shadow (lunar), relative to the body: up and along the horizon */
  dUp: number
  dSide: number
  /** radius of the Moon (solar) or of the umbra (lunar) */
  coverR: number
  /** lunar only: radius of the penumbra */
  penumbraR?: number
  /** solar: Sun completely hidden */
  total: boolean
}

const wrap180 = (d: number) => ((d + 540) % 360) - 180

export function eclipseFrame(body: 'solar' | 'lunar', ms: number, lat: number, lon: number): EclipseFrame {
  if (body === 'solar') {
    const p = topocentric(ms, lat, lon)
    return {
      alt: p.sun.alt, az: p.sun.az, bodyR: p.sun.radius, coverR: p.moon.radius,
      dUp: p.moon.alt - p.sun.alt, dSide: wrap180(p.moon.az - p.sun.az) * Math.cos(p.sun.alt * RAD),
      total: obscuration(p.sep, p.sun.radius, p.moon.radius) >= 1,
    }
  }
  const c = lunarCircumstances(ms)
  const o = observer(ms, lat, lon)
  const m = toHorizontal(o, c.moon.ra, c.moon.dec), s = toHorizontal(o, c.shadow.ra, c.shadow.dec)
  return {
    alt: m.alt, az: m.az, bodyR: c.moonRadius, coverR: c.umbra, penumbraR: c.penumbra,
    dUp: s.alt - m.alt, dSide: wrap180(s.az - m.az) * Math.cos(m.alt * RAD), total: c.umbralMag >= 1,
  }
}

export interface EventDrawing {
  kind: 'solar' | 'lunar' | 'meteor'
  palette: Palette
  natural: boolean
  /** size of the eclipse glyph, 1 = default */
  scale: number
  /** the eclipse at the poster's moment */
  main?: EclipseFrame
  /** smaller glyphs along the body's path, from first to last contact */
  sequence?: EclipseFrame[]
  /** the body's track across the sky during the eclipse, [alt, az] */
  track?: [number, number][]
  /** meteor shower radiant, J2000 */
  radiant?: { ra: number; dec: number; label: string }
  streaks: number
  markRadiant: boolean
}

/** Screen basis at a point of the sky: unit vectors towards the zenith and along the horizon. */
function basis(sky: SkyView, alt: number, az: number) {
  const [x, y] = sky.fromHorizontal(alt, az)
  const [ux, uy] = sky.fromHorizontal(Math.min(89.9, alt + 0.5), az)
  const [sx, sy] = sky.fromHorizontal(alt, az + 0.5 / Math.max(0.05, Math.cos(alt * RAD)))
  const ul = Math.hypot(ux - x, uy - y) || 1, sl = Math.hypot(sx - x, sy - y) || 1
  return { x, y, up: [(ux - x) / ul, (uy - y) / ul], side: [(sx - x) / sl, (sy - y) / sl] }
}

function drawEclipse(ctx: CanvasRenderingContext2D, sky: SkyView, f: EclipseFrame, r: number, kind: 'solar' | 'lunar', pal: Palette, natural: boolean, glow: boolean) {
  const b = basis(sky, f.alt, f.az)
  const k = r / f.bodyR // px per degree
  const ox = b.x + k * (f.dUp * b.up[0] + f.dSide * b.side[0])
  const oy = b.y + k * (f.dUp * b.up[1] + f.dSide * b.side[1])
  if (kind === 'solar') {
    const sun = natural ? SUN : pal.star
    if (glow) {
      const g = ctx.createRadialGradient(b.x, b.y, r * 0.8, b.x, b.y, r * (f.total ? 3.6 : 2.6))
      g.addColorStop(0, rgba(f.total ? '#ffffff' : sun, f.total ? 0.55 : 0.4))
      g.addColorStop(1, rgba(sun, 0))
      ctx.fillStyle = g
      ctx.beginPath(); ctx.arc(b.x, b.y, r * 3.6, 0, Math.PI * 2); ctx.fill()
    }
    if (f.total) {
      // corona: soft streamers
      ctx.strokeStyle = rgba(natural ? '#ffffff' : pal.star, 0.35)
      ctx.lineWidth = Math.max(0.6, r * 0.05)
      ctx.beginPath()
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + 0.3 * Math.sin(i * 7.3)
        const l = r * (1.4 + 0.9 * Math.abs(Math.sin(i * 2.17)))
        ctx.moveTo(b.x + Math.cos(a) * r * 1.02, b.y + Math.sin(a) * r * 1.02)
        ctx.lineTo(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l)
      }
      ctx.stroke()
    }
    ctx.save()
    ctx.fillStyle = sun
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill()
    // the Moon only shows where it covers the Sun (it never hides stars or a neighbouring phase)
    ctx.clip()
    ctx.fillStyle = pal.sky
    ctx.beginPath(); ctx.arc(ox, oy, f.coverR * k, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    if (glow) {
      // a faint rim so the Moon's edge reads outside the Sun as well
      ctx.strokeStyle = rgba(sun, 0.3)
      ctx.lineWidth = Math.max(0.5, r * 0.03)
      ctx.beginPath(); ctx.arc(ox, oy, f.coverR * k, 0, Math.PI * 2); ctx.stroke()
    }
  } else {
    const moon = natural ? MOON : pal.star
    ctx.save()
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2)
    ctx.fillStyle = moon
    ctx.fill()
    ctx.clip()
    const pr = (f.penumbraR ?? f.coverR) * k, ur = f.coverR * k
    const g = ctx.createRadialGradient(ox, oy, ur, ox, oy, pr)
    g.addColorStop(0, 'rgba(0,0,0,0.42)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(ox, oy, pr, 0, Math.PI * 2); ctx.fill()
    const u = ctx.createRadialGradient(ox, oy, 0, ox, oy, ur)
    u.addColorStop(0, rgba(natural ? '#5a1d0c' : pal.sky, 0.95))
    u.addColorStop(1, rgba(natural ? COPPER : pal.sky, 0.82))
    ctx.fillStyle = u
    ctx.beginPath(); ctx.arc(ox, oy, ur, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    ctx.strokeStyle = rgba(moon, 0.6)
    ctx.lineWidth = Math.max(0.6, r * 0.04)
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.stroke()
  }
}

/** Small deterministic PRNG so meteors stay put between renders. */
function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Point at angular distance `d` (°) along bearing `b` (radians, from north through east) from RA/Dec. */
function offset(ra: number, dec: number, d: number, b: number) {
  const p = dec * RAD, dr = d * RAD
  const sp = Math.sin(p) * Math.cos(dr) + Math.cos(p) * Math.sin(dr) * Math.cos(b)
  const dl = Math.atan2(Math.sin(b) * Math.sin(dr) * Math.cos(p), Math.cos(dr) - Math.sin(p) * sp)
  return { ra: ra + dl / RAD, dec: Math.asin(sp) / RAD }
}

/** Overlay for the star map: the eclipse glyphs or the meteor shower. */
export function eventOverlay(d: EventDrawing) {
  return (ctx: CanvasRenderingContext2D, sky: SkyView) => {
    const { unit } = sky
    const pal = d.palette
    if (d.kind === 'meteor' && d.radiant) {
      const rad = d.radiant
      const rnd = mulberry(1013)
      for (let i = 0; i < d.streaks; i++) {
        const bearing = rnd() * Math.PI * 2
        const d0 = 6 + rnd() * 60
        const L = 4 + rnd() ** 1.6 * 16
        const bright = rnd()
        const a = offset(rad.ra, rad.dec, d0, bearing), b = offset(rad.ra, rad.dec, d0 + L, bearing)
        const pa = sky.project(a.ra, a.dec), pb = sky.project(b.ra, b.dec)
        if (pa.alt < 1 || pb.alt < 1) continue
        const w = unit * (1.2 + 3 * bright)
        const nx = -(pb.y - pa.y), ny = pb.x - pa.x, nl = Math.hypot(nx, ny) || 1
        const g = ctx.createLinearGradient(pa.x, pa.y, pb.x, pb.y)
        g.addColorStop(0, rgba(pal.star, 0))
        g.addColorStop(0.85, rgba(pal.star, 0.55 + 0.4 * bright))
        g.addColorStop(1, rgba(pal.star, 0.95))
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(pa.x, pa.y)
        ctx.lineTo(pb.x + (nx / nl) * w / 2, pb.y + (ny / nl) * w / 2)
        ctx.lineTo(pb.x - (nx / nl) * w / 2, pb.y - (ny / nl) * w / 2)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = rgba(pal.star, 0.95)
        ctx.beginPath(); ctx.arc(pb.x, pb.y, w * 0.55, 0, Math.PI * 2); ctx.fill()
      }
      const q = sky.project(rad.ra, rad.dec)
      if (d.markRadiant && q.alt > 0) {
        ctx.strokeStyle = rgba(pal.ring, 0.9)
        ctx.lineWidth = Math.max(0.8, unit * 1.5)
        ctx.beginPath(); ctx.arc(q.x, q.y, unit * 10, 0, Math.PI * 2); ctx.stroke()
        ctx.beginPath()
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(q.x + dx * unit * 14, q.y + dy * unit * 14); ctx.lineTo(q.x + dx * unit * 22, q.y + dy * unit * 22) }
        ctx.stroke()
        ctx.fillStyle = rgba(pal.label, 0.95)
        ctx.font = sky.labelFont(unit * 15, 600)
        ctx.textBaseline = 'middle'
        spacedText(ctx, rad.label.toUpperCase(), q.x, q.y + unit * 38, unit * 2.5)
      }
      return
    }
    if ((d.kind === 'solar' || d.kind === 'lunar') && d.main) {
      if (d.track && d.track.length > 1) {
        ctx.strokeStyle = rgba(pal.line, 0.5)
        ctx.lineWidth = Math.max(0.6, unit * 1.2)
        ctx.setLineDash([unit * 3, unit * 5])
        ctx.beginPath()
        d.track.forEach(([alt, az], i) => { const [x, y] = sky.fromHorizontal(alt, az); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
        ctx.stroke()
        ctx.setLineDash([])
      }
      const seq = d.sequence ?? []
      // small phases never overlap each other: size them to the gap between neighbours on screen
      const pts = seq.map((f) => sky.fromHorizontal(f.alt, f.az))
      const gap = Math.min(...pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])))
      const small = Math.min(unit * 9 * d.scale, gap * 0.42)
      if (small > unit * 2) for (const f of seq) if (f.alt > -1) drawEclipse(ctx, sky, f, small, d.kind, pal, d.natural, false)
      if (d.main.alt > -1) drawEclipse(ctx, sky, d.main, unit * 24 * d.scale, d.kind, pal, d.natural, true)
    }
  }
}
