import { FONTS, drawSky, drawWatermark, fitFont, rgba, spacedText, type MapOptions, type Palette, type SkyData } from '../star-map/render'
import { begin, drawStats } from '../personal/art'
import { drawRealMoon, hexRgb, lum } from '../moon-date/surface'
import { drawMoonDisc, type MoonAt } from '../moon-date/moon'

export type Art = 'stars' | 'moon'

export interface BirthOptions {
  art: Art
  /** star map: the sky data and the map settings (palette, constellations…) */
  data: SkyData | null
  sky: MapOptions
  moon: MoonAt
  realMoon: boolean
  layout: 'poster' | 'art'
  frame: boolean
  palette: Palette
  font: string
  glow: boolean
  name: string
  subtitle: string
  stats: { label: string; value: string }[]
  lines: string[]
}

/**
 * The birth poster: the sky (or the moon) of the birth night in a circle, the name
 * set large, and weight, length and time as a row of figures.
 */
export function renderBirth(canvas: HTMLCanvasElement, width: number, height: number, o: BirthOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = FONTS[o.font] ?? FONTS.playfair
  const poster = o.layout === 'poster'
  const margin = Math.min(W, H) * 0.085
  const textH = poster ? Math.min(H * 0.33, W * 0.5) : 0
  const artH = H - 2 * margin - textH
  const R = Math.min(W - 2 * margin, artH) / 2 / (o.art === 'stars' && o.sky.ring !== 'none' ? 1.04 : 1)
  const cx = W / 2, cy = margin + artH / 2 + (poster ? margin * 0.15 : 0)

  if (o.frame) {
    ctx.strokeStyle = rgba(pal.ring, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = margin * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }

  if (o.art === 'stars') {
    if (o.data) drawSky(ctx, o.data, o.sky, cx, cy, R)
  } else {
    const m = o.moon
    const r = R * 0.86
    // a moon on the poster's sky: a soft disc behind it when the sky differs from the paper
    if (pal.sky.toLowerCase() !== pal.bg.toLowerCase()) {
      ctx.fillStyle = pal.sky
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
    }
    const lightTheme = lum(hexRgb(pal.star)) < lum(hexRgb(pal.sky))
    const lit = lightTheme ? '#fffdf8' : pal.star
    const right = (m.phase < 0.5) !== (o.sky.lat < 0)
    const limb = right ? 0 : Math.PI, face = o.sky.lat < 0 ? Math.PI : 0
    if (o.realMoon) {
      if (o.glow && !lightTheme && m.illumination > 0.02) {
        const g = ctx.createRadialGradient(cx, cy, r * 0.95, cx, cy, r * 1.3)
        g.addColorStop(0, rgba(pal.star, 0.16 * m.illumination)); g.addColorStop(1, rgba(pal.star, 0))
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2); ctx.fill()
      }
      drawRealMoon(ctx, cx, cy, r, m.illumination, limb, face, lightTheme ? pal.star : pal.sky, lit)
      if (lightTheme) {
        ctx.strokeStyle = rgba(pal.star, 0.55)
        ctx.lineWidth = Math.max(1, r * 0.005)
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
      }
    } else {
      drawMoonDisc(ctx, cx, cy, r, m.illumination, limb, face, lightTheme
        ? { lit, dark: rgba(pal.star, 0.82), sea: rgba(pal.star, 0.2), outline: rgba(pal.star, 0.55), detail: false, glow: false }
        : { lit: pal.star, dark: rgba(pal.star, 0.07), sea: rgba(pal.sky, 0.36), outline: rgba(pal.star, 0.22), detail: false, glow: o.glow })
    }
    if (o.sky.ring !== 'none') {
      ctx.strokeStyle = pal.ring
      ctx.lineWidth = Math.max(1, R * 0.0044)
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke()
      if (o.sky.ring !== 'thin') {
        ctx.lineWidth = Math.max(0.8, R * 0.0022)
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0, Math.PI * 2); ctx.stroke()
      }
    }
  }

  if (poster) {
    const top = H - margin - textH
    const maxW = W - 2 * margin
    ctx.fillStyle = pal.text
    ctx.textBaseline = 'alphabetic'
    let y = top + textH * 0.27
    if (o.name.trim()) {
      const t = font.upper ? o.name.toUpperCase() : o.name
      const spacing = font.upper ? 0.1 : 0
      const size = fitFont(ctx, t, font.title, font.titleWeight, textH * (font.title.includes('Great Vibes') ? 0.3 : 0.22), maxW, spacing)
      ctx.font = `${font.titleWeight} ${size}px ${font.title}`
      spacedText(ctx, t, cx, y, size * spacing)
    }
    y += textH * 0.13
    if (o.subtitle.trim()) {
      const size = fitFont(ctx, o.subtitle, font.body, 400, textH * 0.068, maxW)
      ctx.font = `400 ${size}px ${font.body}`
      ctx.fillStyle = rgba(pal.text, 0.85)
      spacedText(ctx, o.subtitle, cx, y, 0)
    }
    y += textH * 0.3
    drawStats(ctx, o.stats, { cx, y, maxW: maxW * 0.92, size: textH * 0.105, valueFont: font.title, valueWeight: font.titleWeight, labelFont: font.body, color: pal.text })
    y += textH * 0.16
    const details = o.lines.filter((l) => l.trim())
    ctx.fillStyle = rgba(pal.text, 0.8)
    for (const line of details) {
      const txt = line.toUpperCase()
      const size = fitFont(ctx, txt, font.body, 400, textH * 0.046, maxW, 0.18)
      ctx.font = `400 ${size}px ${font.body}`
      spacedText(ctx, txt, cx, y, size * 0.18)
      y += textH * 0.075
    }
  }
  if (watermark) drawWatermark(ctx, W, H, watermark, font.body)
}
