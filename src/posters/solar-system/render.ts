import type { HelioBody, SolarPlanet } from '../star-map/astro'
import { FONTS, drawTextBlock, drawWatermark, fitFont, rgba, spacedText, type Palette } from '../star-map/render'

export interface SystemOptions {
  bodies: HelioBody[]
  /** 'even': orbits evenly spaced (readable); 'scaled': spacing follows the real distances, compressed */
  spacing: 'even' | 'scaled'
  /** 'equinox': 0° (vernal equinox) points right; 'earth': rotated so Earth sits at the bottom */
  orientation: 'equinox' | 'earth'
  outer: boolean
  labels: boolean
  rays: boolean
  zodiac: boolean
  stars: boolean
  naturalColors: boolean
  planetScale: number
  ring: 'none' | 'thin' | 'double' | 'ticks'
  palette: Palette
  font: string
  glow: boolean
  layout: 'poster' | 'map'
  frame: boolean
  title: string
  subtitle: string
  lines: string[]
  lang: 'en' | 'nl'
  /** Planet to circle (usually Earth), or null */
  highlight: SolarPlanet | null
  watermark?: string
}

const RAD = Math.PI / 180

export const PLANET_LABELS: Record<SolarPlanet, { en: string; nl: string }> = {
  Mercury: { en: 'Mercury', nl: 'Mercurius' }, Venus: { en: 'Venus', nl: 'Venus' }, Earth: { en: 'Earth', nl: 'Aarde' }, Mars: { en: 'Mars', nl: 'Mars' },
  Jupiter: { en: 'Jupiter', nl: 'Jupiter' }, Saturn: { en: 'Saturn', nl: 'Saturnus' }, Uranus: { en: 'Uranus', nl: 'Uranus' }, Neptune: { en: 'Neptune', nl: 'Neptunus' },
}

/** Relative disc sizes: ordered like the real ones, squeezed so the small planets stay visible. */
const SIZE: Record<SolarPlanet, number> = { Mercury: 6, Venus: 9.5, Earth: 10, Mars: 7.5, Jupiter: 21, Saturn: 17, Uranus: 13, Neptune: 13 }
const NATURAL: Record<SolarPlanet, string> = {
  Mercury: '#b8b1a7', Venus: '#e9d3a1', Earth: '#5d93db', Mars: '#d4643f',
  Jupiter: '#d9b38a', Saturn: '#e4cf97', Uranus: '#a3dbe0', Neptune: '#6283e3',
}
const SUN = '#ffcf6e'

export const ZODIAC = {
  en: ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'],
  nl: ['Ram', 'Stier', 'Tweelingen', 'Kreeft', 'Leeuw', 'Maagd', 'Weegschaal', 'Schorpioen', 'Boogschutter', 'Steenbok', 'Waterman', 'Vissen'],
}

/** Small deterministic PRNG so the background stars stay put between renders. */
function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Draw the whole planet-alignment poster into a canvas of the given pixel size. */
export function renderSystem(canvas: HTMLCanvasElement, width: number, height: number, opt: SystemOptions) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  const pal = opt.palette
  const font = FONTS[opt.font] ?? FONTS.playfair
  const labelFont = (size: number, weight = 400) => `${weight} ${size}px ${font.body}`

  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, W, H)

  const margin = Math.min(W, H) * 0.09
  const poster = opt.layout === 'poster'
  const textH = poster ? Math.min(H * 0.24, W * 0.36) : 0
  const ringPad = opt.zodiac ? 0.085 : opt.ring === 'none' ? 0 : 0.035
  const D = Math.min(W - 2 * margin, H - 2 * margin - textH) / (1 + 2 * ringPad)
  const R = D / 2
  const cx = W / 2
  const cy = poster ? margin + (H - 2 * margin - textH) / 2 : H / 2
  const unit = D / 1000

  if (opt.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }

  const bodies = opt.bodies.filter((b) => opt.outer || (b.name !== 'Uranus' && b.name !== 'Neptune'))
  const earth = opt.bodies.find((b) => b.name === 'Earth')
  // screen angle for an ecliptic longitude: counter-clockwise as seen from the north, 0° to the right
  const rot = opt.orientation === 'earth' && earth ? -90 - earth.lon : 0
  const toXY = (lon: number, r: number): [number, number] => {
    const a = (lon + rot) * RAD
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)]
  }

  // ---- orbit radii
  const inner = R * 0.17, outerR = R * 0.9
  const radii = (() => {
    if (opt.spacing === 'even') return bodies.map((_, i) => inner + ((outerR - inner) * i) / Math.max(1, bodies.length - 1))
    // log-like compression: inner planets get room, Neptune still sits clearly far out
    const f = (a: number) => Math.log(1 + a / 0.3)
    const lo = f(bodies[0].a), hi = f(bodies[bodies.length - 1].a)
    return bodies.map((b) => inner + ((outerR - inner) * (f(b.a) - lo)) / (hi - lo))
  })()

  // ---- disc
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip()
  ctx.fillStyle = pal.sky
  ctx.fillRect(cx - R, cy - R, D, D)
  if (opt.glow) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R)
    g.addColorStop(0, rgba(opt.naturalColors ? SUN : pal.milky, 0.16))
    g.addColorStop(0.35, rgba(opt.naturalColors ? SUN : pal.milky, 0.05))
    g.addColorStop(1, rgba(pal.milky, 0))
    ctx.fillStyle = g
    ctx.fillRect(cx - R, cy - R, D, D)
  }
  if (opt.stars) {
    const rnd = mulberry(7)
    ctx.fillStyle = pal.star
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R
      const m = rnd() ** 3
      ctx.globalAlpha = 0.18 + 0.55 * m
      ctx.beginPath(); ctx.arc(cx + d * Math.cos(a), cy + d * Math.sin(a), unit * (0.7 + 1.9 * m), 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // ---- orbits
  ctx.strokeStyle = rgba(pal.line, 0.38)
  ctx.lineWidth = Math.max(0.7, unit * 1.3)
  for (const r of radii) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke() }

  // ---- rays from the Sun through each planet
  if (opt.rays) {
    ctx.strokeStyle = rgba(pal.line, 0.5)
    ctx.lineWidth = Math.max(0.6, unit * 1)
    ctx.setLineDash([unit * 3, unit * 5])
    ctx.beginPath()
    bodies.forEach((b) => {
      const [x0, y0] = toXY(b.lon, inner * 0.45)
      const [x1, y1] = toXY(b.lon, R)
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
    })
    ctx.stroke()
    ctx.setLineDash([])
  }

  // ---- the Sun
  const sunR = unit * 30 * Math.min(1.4, opt.planetScale)
  const sunColor = opt.naturalColors ? SUN : pal.star
  if (opt.glow) {
    const g = ctx.createRadialGradient(cx, cy, sunR * 0.6, cx, cy, sunR * 3.2)
    g.addColorStop(0, rgba(sunColor, 0.45))
    g.addColorStop(1, rgba(sunColor, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(cx, cy, sunR * 3.2, 0, Math.PI * 2); ctx.fill()
  }
  ctx.fillStyle = sunColor
  ctx.beginPath(); ctx.arc(cx, cy, sunR, 0, Math.PI * 2); ctx.fill()

  // ---- planets
  const placed: { name: SolarPlanet; x: number; y: number; r: number }[] = []
  bodies.forEach((b, i) => {
    const [x, y] = toXY(b.lon, radii[i])
    const r = SIZE[b.name] * unit * opt.planetScale
    const color = opt.naturalColors ? NATURAL[b.name] : pal.star
    // a little shadow ring so planets read on top of their orbit line
    ctx.fillStyle = pal.sky
    ctx.beginPath(); ctx.arc(x, y, r + unit * 3.5, 0, Math.PI * 2); ctx.fill()
    if (b.name === 'Saturn') {
      ctx.save()
      ctx.translate(x, y); ctx.rotate(-0.45)
      ctx.strokeStyle = rgba(color, 0.9)
      ctx.lineWidth = Math.max(1, r * 0.16)
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.85, r * 0.55, 0, Math.PI, Math.PI * 2); ctx.stroke()
      ctx.restore()
    }
    // lit from the Sun: a soft terminator shading the far side
    ctx.fillStyle = color
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    const ang = Math.atan2(cy - y, cx - x)
    const sh = ctx.createLinearGradient(x + Math.cos(ang) * r, y + Math.sin(ang) * r, x - Math.cos(ang) * r, y - Math.sin(ang) * r)
    sh.addColorStop(0.45, 'rgba(0,0,0,0)')
    sh.addColorStop(1, 'rgba(0,0,0,0.38)')
    ctx.fillStyle = sh
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    if (b.name === 'Saturn') {
      ctx.save()
      ctx.translate(x, y); ctx.rotate(-0.45)
      ctx.strokeStyle = rgba(color, 0.9)
      ctx.lineWidth = Math.max(1, r * 0.16)
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.85, r * 0.55, 0, 0, Math.PI); ctx.stroke()
      ctx.restore()
    }
    if (opt.highlight === b.name) {
      ctx.strokeStyle = pal.ring
      ctx.lineWidth = Math.max(1, unit * 1.6)
      ctx.beginPath(); ctx.arc(x, y, r + unit * 9, 0, Math.PI * 2); ctx.stroke()
    }
    placed.push({ name: b.name, x, y, r: opt.highlight === b.name ? r + unit * 9 : b.name === 'Saturn' ? r * 1.9 : r })
  })

  // ---- labels: beside each planet, on the first side that doesn't hit another planet or label
  if (opt.labels) {
    const size = unit * 14, spacing = size * 0.14
    ctx.font = labelFont(size, 600)
    ctx.fillStyle = rgba(pal.label, 0.92)
    ctx.textBaseline = 'middle'
    type Box = [number, number, number, number]
    const boxes: Box[] = placed.map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r])
    const hits = (b: Box) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])
    for (const p of placed) {
      const name = PLANET_LABELS[p.name][opt.lang].toUpperCase()
      const tw = ctx.measureText(name).width + spacing * (name.length - 1)
      const gap = p.r + unit * 9, h = size * 1.1
      const outward = p.x >= cx ? 1 : -1
      // candidate centres: outward side, inward side, below, above
      const cands: [number, number][] = [
        [p.x + outward * (gap + tw / 2), p.y], [p.x - outward * (gap + tw / 2), p.y],
        [p.x, p.y + gap + h / 2], [p.x, p.y - gap - h / 2],
      ]
      const toBox = ([x, y]: [number, number]): Box => [x - tw / 2 - unit * 2, y - h / 2, x + tw / 2 + unit * 2, y + h / 2]
      const best = cands.find((c) => !hits(toBox(c))) ?? cands[0]
      boxes.push(toBox(best))
      spacedText(ctx, name, best[0], best[1], spacing)
    }
  }
  ctx.restore() // end clip

  // ---- ring
  ctx.strokeStyle = pal.ring
  if (opt.ring !== 'none') {
    ctx.lineWidth = Math.max(1, unit * 2.2)
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke()
    if (opt.ring === 'double' || opt.ring === 'ticks') {
      ctx.lineWidth = Math.max(0.8, unit * 1.1)
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0, Math.PI * 2); ctx.stroke()
    }
    if (opt.ring === 'ticks') {
      ctx.lineWidth = Math.max(0.6, unit * 1)
      ctx.beginPath()
      for (let a = 0; a < 360; a += 2) {
        const len = a % 10 === 0 ? 0.03 : 0.015
        const [x0, y0] = toXY(a, R), [x1, y1] = toXY(a, R * (1 + len))
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
      }
      ctx.stroke()
    }
  }

  // ---- zodiac: twelve 30° sectors of ecliptic longitude, named around the outside
  if (opt.zodiac) {
    const base = opt.ring === 'none' ? R : R * (opt.ring === 'thin' ? 1.0 : 1.03)
    const r0 = base + unit * (opt.ring === 'ticks' ? 34 : 10)
    const r1 = r0 + D * 0.055
    ctx.strokeStyle = rgba(pal.ring, 0.55)
    ctx.lineWidth = Math.max(0.7, unit * 1.1)
    ctx.beginPath()
    for (let s = 0; s < 12; s++) {
      const [x0, y0] = toXY(s * 30, r0), [x1, y1] = toXY(s * 30, r1)
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1)
    }
    ctx.stroke()
    ctx.fillStyle = rgba(pal.label, 0.85)
    ctx.textBaseline = 'middle'
    const rm = (r0 + r1) / 2
    for (let s = 0; s < 12; s++) {
      const name = ZODIAC[opt.lang][s].toUpperCase()
      const size = fitFont(ctx, name, font.body, 600, unit * 15, ((30 * RAD) * rm) * 0.82, 0.2)
      ctx.font = labelFont(size, 600)
      // letters follow the circle, reading left to right on top and bottom alike
      const mid = s * 30 + 15
      const screen = (((mid + rot) % 360) + 360) % 360
      const bottom = screen > 180 && screen < 360
      const chars = [...name]
      const widths = chars.map((c) => ctx.measureText(c).width + size * 0.2)
      const total = widths.reduce((a, w) => a + w, 0) - size * 0.2
      let along = -total / 2
      for (let i = 0; i < chars.length; i++) {
        const offset = (along + widths[i] / 2 - size * 0.1) / rm // radians
        const lon = mid + (bottom ? offset : -offset) / RAD
        const [x, y] = toXY(lon, rm)
        const a = (lon + rot) * RAD
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(bottom ? -a - Math.PI / 2 : -a + Math.PI / 2)
        ctx.textAlign = 'center'
        ctx.fillText(chars[i], 0, 0)
        ctx.restore()
        along += widths[i]
      }
    }
  }

  if (poster) drawTextBlock(ctx, { W, H, margin, textH, unit }, font, pal, opt.title, opt.subtitle, opt.lines)
  if (opt.watermark) drawWatermark(ctx, W, H, opt.watermark, font.body)
}
