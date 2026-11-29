import { rgba } from '../star-map/render'
import { artLayout, begin, finishPoster, fontOf, type ArtLayout, type ArtPalette } from '../personal/art'
import { fmtTime } from './audio'

export type Style = 'bars' | 'smooth' | 'dots' | 'circle' | 'mirror' | 'line' | 'gradient' | 'ridges' | 'sunburst' | 'spiral'

/** Styles drawn around the centre rather than along a line. */
export const RADIAL: Style[] = ['circle', 'sunburst', 'spiral']

export interface WaveOptions {
  values: number[]; style: Style; gap: number; round: boolean; height: number
  /** stroke weight of the line styles, 0–1 */
  weight: number
  /** ridges: the number of stacked lines; spiral: the number of turns */
  rows: number; turns: number
  player: boolean; progress: number; length: number
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

type Pt = readonly [number, number]

/** A light 1-2-1 blur, so line styles follow the shape of the sound rather than every spike. */
const soften = (v: number[]) => v.map((x, i) => (v[Math.max(0, i - 1)] + 2 * x + v[Math.min(v.length - 1, i + 1)]) / 4)

/**
 * A smooth curve through points with rising x, as cubic Béziers (monotone, Fritsch–Carlson):
 * it never overshoots a point, so it stays above a baseline and off the centre line.
 */
function curveThrough(p: Path2D, pts: Pt[]) {
  const n = pts.length
  if (!n) return
  p.moveTo(pts[0][0], pts[0][1])
  if (n === 1) return
  const d: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / Math.max(1e-9, pts[i + 1][0] - pts[i][0]))
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0]); else if (i === n - 1) m.push(d[n - 2])
    else m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2)
  }
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3
    p.bezierCurveTo(x0 + h, y0 + m[i] * h, x1 - h, y1 - m[i + 1] * h, x1, y1)
  }
}

/**
 * Paint once in ink, or, with the player on, the played part (left of `split`)
 * in ink and the rest in the soft colour.
 */
function splitPaint(ctx: CanvasRenderingContext2D, L: ArtLayout, o: WaveOptions, split: number, paint: (color: string) => void) {
  if (!o.player) { paint(o.palette.ink); return }
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, split, L.H); ctx.clip(); paint(o.palette.ink); ctx.restore()
  ctx.save(); ctx.beginPath(); ctx.rect(split, 0, L.W - split, L.H); ctx.clip(); paint(o.palette.soft); ctx.restore()
}

export function renderWave(canvas: HTMLCanvasElement, width: number, height: number, o: WaveOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const n = o.values.length
  const colorAt = (f: number) => (!o.player || f <= o.progress ? pal.ink : pal.soft)
  const lineW = Math.max(1, L.unit * (1.2 + 7 * o.weight))

  if (RADIAL.includes(o.style)) {
    const R = Math.min(L.w, L.h) / 2
    const cx = L.cx, cy = L.cy
    let button: number
    if (o.style === 'circle') {
      const r0 = R * (0.62 - 0.3 * o.height)
      const lw = ((2 * Math.PI * r0) / n) * (1 - o.gap)
      ctx.lineWidth = Math.max(1, lw)
      ctx.lineCap = o.round ? 'round' : 'butt'
      const room = R - r0 - (o.round ? lw / 2 : 0)
      o.values.forEach((v, i) => {
        const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2
        const len = Math.max(lw * 0.2, v * room)
        ctx.strokeStyle = colorAt((i + 0.5) / n)
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
        ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len))
        ctx.stroke()
      })
      button = r0 * 0.42
    } else if (o.style === 'sunburst') {
      // tapered rays from a small sun: each ray a thin wedge whose reach is the loudness
      const r0 = R * (o.player ? 0.17 : 0.12)
      const reach = (R - r0) * (0.55 + 0.45 * o.height)
      // ray width at its foot: a share of the spacing halfway out, so many rays stay visible
      const foot = ((Math.PI * (r0 + reach / 2)) / n) * (1 - o.gap * 0.85)
      o.values.forEach((v, i) => {
        const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI * 2
        const len = Math.max(R * 0.015, v * reach)
        const ux = Math.cos(a), uy = Math.sin(a)
        ctx.fillStyle = colorAt((i + 0.5) / n)
        ctx.beginPath()
        ctx.moveTo(cx + ux * r0 - uy * foot, cy + uy * r0 + ux * foot)
        ctx.lineTo(cx + ux * (r0 + len), cy + uy * (r0 + len))
        ctx.lineTo(cx + ux * r0 + uy * foot, cy + uy * r0 - ux * foot)
        ctx.closePath()
        ctx.fill()
      })
      if (!o.player) {
        ctx.fillStyle = pal.accent
        ctx.beginPath(); ctx.arc(cx, cy, r0 * 0.86, 0, Math.PI * 2); ctx.fill()
      }
      button = r0 * 0.86
    } else {
      // spiral: a ribbon wound outwards from the centre, as wide as the sound is loud
      const turns = Math.max(1, o.turns)
      const rIn = R * (o.player ? 0.2 : 0.08)
      const pitch = (R - rIn) / (turns + 0.5)
      const halfMax = pitch * (0.14 + 0.33 * o.height)
      const minHalf = Math.max(0.5, L.unit * 0.8)
      const at = (i: number, side: number): Pt => {
        const f = i / (n - 1)
        const a = -Math.PI / 2 + f * turns * Math.PI * 2
        const r = rIn + halfMax + f * (R - rIn - 2 * halfMax) + side * Math.max(minHalf, o.values[i] * halfMax)
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
      }
      const ribbon = (i0: number, i1: number, color: string) => {
        if (i1 <= i0) return
        ctx.fillStyle = color
        ctx.beginPath()
        for (let i = i0; i <= i1; i++) { const [x, y] = at(i, 1); if (i === i0) ctx.moveTo(x, y); else ctx.lineTo(x, y) }
        for (let i = i1; i >= i0; i--) { const [x, y] = at(i, -1); ctx.lineTo(x, y) }
        ctx.closePath()
        ctx.fill()
      }
      const cut = o.player ? Math.round(o.progress * (n - 1)) : n - 1
      ribbon(0, cut, pal.ink)
      ribbon(cut, n - 1, pal.soft)
      button = rIn * 0.62
    }
    if (o.player) drawPlay(ctx, cx, cy, button, pal)
  } else {
    const playerH = o.player ? Math.min(L.h * 0.2, L.w * 0.16) : 0
    const room = L.h - playerH
    const waveH = o.style === 'ridges'
      ? Math.min(room * 0.96, L.w * (0.55 + 0.75 * o.height))
      : Math.min(room * 0.9, L.w * (0.2 + 0.5 * o.height))
    const cy = L.y + room / 2 + (o.player ? playerH * 0.1 : 0)
    const step = L.w / n
    const bw = Math.max(1, step * (1 - o.gap))
    const split = L.x + L.w * (o.player ? o.progress : 1)
    const xs = (i: number) => L.x + (i + 0.5) * step
    if (o.style === 'bars') {
      o.values.forEach((v, i) => {
        const x = L.x + i * step + (step - bw) / 2
        const h = Math.max(bw * (o.round ? 1 : 0.4), v * waveH)
        ctx.fillStyle = colorAt((i + 0.5) / n)
        ctx.beginPath()
        ctx.roundRect(x, cy - h / 2, bw, h, o.round ? bw / 2 : 0)
        ctx.fill()
      })
    } else if (o.style === 'dots') {
      const d = bw
      const pitch = d * (1 + o.gap * 0.8)
      const maxDots = Math.max(1, Math.floor(waveH / 2 / pitch))
      o.values.forEach((v, i) => {
        const x = xs(i)
        const k = Math.round(v * maxDots)
        ctx.fillStyle = colorAt((i + 0.5) / n)
        for (let j = -k; j <= k; j++) {
          ctx.beginPath()
          if (o.round) ctx.arc(x, cy + j * pitch, d / 2, 0, Math.PI * 2)
          else ctx.rect(x - d / 2, cy + j * pitch - d / 2, d, d)
          ctx.fill()
        }
      })
    } else if (o.style === 'smooth') {
      // a mirrored filled envelope through the bar tops
      const pts = o.values.map((v, i) => [xs(i), Math.max(waveH * 0.004, (v * waveH) / 2)] as const)
      const shape = new Path2D()
      shape.moveTo(L.x, cy)
      const edge = (sign: number, list: readonly (readonly [number, number])[]) => {
        for (let i = 0; i < list.length - 1; i++) {
          const [x0, h0] = list[i], [x1, h1] = list[i + 1]
          shape.quadraticCurveTo(x0, cy + sign * h0, (x0 + x1) / 2, cy + sign * (h0 + h1) / 2)
        }
        const [xl, hl] = list[list.length - 1]
        shape.lineTo(xl, cy + sign * hl)
      }
      edge(-1, pts)
      shape.lineTo(L.x + L.w, cy)
      edge(1, [...pts].reverse())
      shape.lineTo(L.x, cy)
      shape.closePath()
      splitPaint(ctx, L, o, split, (c) => { ctx.fillStyle = c; ctx.fill(shape) })
    } else if (o.style === 'mirror') {
      // the envelope drawn as nested outlines above and below a centre line
      const levels = [1, 0.62, 0.3]
      // softened, and eased to nothing over the first and last few samples so the outlines meet gently
      const soft = soften(o.values).map((v, i) => v * Math.min(1, i / 3, (n - 1 - i) / 3))
      const curves = levels.map((s) => {
        const p = new Path2D()
        for (const sign of [-1, 1]) {
          const pts = soft.map((v, i): Pt => [xs(i), cy + sign * s * v * waveH / 2])
          curveThrough(p, pts)
        }
        return p
      })
      splitPaint(ctx, L, o, split, (c) => {
        ctx.strokeStyle = c
        ctx.lineCap = 'butt'; ctx.lineJoin = 'round'
        curves.forEach((p, k) => {
          ctx.globalAlpha = 1 - k * 0.25
          ctx.lineWidth = lineW * (1 - k * 0.22)
          ctx.stroke(p)
        })
        ctx.globalAlpha = 1
        ctx.lineWidth = Math.max(1, lineW * 0.45)
        ctx.beginPath(); ctx.moveTo(L.x, cy); ctx.lineTo(L.x + L.w, cy); ctx.stroke()
      })
    } else if (o.style === 'line') {
      // one continuous pen line swinging up and down with the loudness
      const pts: Pt[] = [[L.x, cy], ...o.values.map((v, i): Pt => [xs(i), cy + (i % 2 ? 1 : -1) * Math.max(0.01, v) * waveH / 2]), [L.x + L.w, cy]]
      const p = new Path2D()
      curveThrough(p, pts)
      splitPaint(ctx, L, o, split, (c) => {
        ctx.strokeStyle = c
        ctx.lineWidth = lineW
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.stroke(p)
      })
    } else if (o.style === 'gradient') {
      // a filled landscape rising from a baseline, shaded from the accent at the peaks to ink
      const base = cy + waveH / 2
      const shape = new Path2D()
      curveThrough(shape, [[L.x, base], ...o.values.map((v, i): Pt => [xs(i), base - Math.max(0.004, v) * waveH]), [L.x + L.w, base]])
      shape.closePath()
      const g = ctx.createLinearGradient(0, base - waveH, 0, base)
      g.addColorStop(0, pal.accent)
      g.addColorStop(0.45, pal.ink)
      g.addColorStop(1, rgba(pal.ink, 0.55))
      if (o.player) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, split, L.H); ctx.clip(); ctx.fillStyle = g; ctx.fill(shape); ctx.restore()
        ctx.save(); ctx.beginPath(); ctx.rect(split, 0, L.W - split, L.H); ctx.clip(); ctx.fillStyle = pal.soft; ctx.fill(shape); ctx.restore()
      } else { ctx.fillStyle = g; ctx.fill(shape) }
      ctx.strokeStyle = pal.ink
      ctx.lineWidth = Math.max(1, L.unit * 2)
      ctx.beginPath(); ctx.moveTo(L.x, base); ctx.lineTo(L.x + L.w, base); ctx.stroke()
    } else {
      // ridges: the clip cut into rows and stacked, each line hiding the ones behind it
      const rows = Math.max(2, Math.round(o.rows))
      const per = Math.max(2, Math.floor(n / rows))
      // peaks reach a few rows up; the height slider sets how many
      const k = 1.2 + 4 * o.height
      const dy = waveH / (rows - 1 + k)
      const amp = dy * k
      const top = cy - waveH / 2
      const soft = soften(o.values)
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      for (let r = 0; r < rows; r++) {
        const y = top + amp + r * dy
        const vals = soft.slice(r * per, (r + 1) * per)
        const sx = L.w / (vals.length - 1)
        const pts: Pt[] = vals.map((v, j) => [L.x + j * sx, y - v * amp])
        const line = new Path2D()
        curveThrough(line, pts)
        const fill = new Path2D()
        curveThrough(fill, pts)
        fill.lineTo(L.x + L.w, y + lineW); fill.lineTo(L.x, y + lineW); fill.closePath()
        ctx.fillStyle = pal.bg
        ctx.fill(fill)
        const f0 = r / rows, f1 = (r + 1) / rows
        const paint = (c: string) => { ctx.strokeStyle = c; ctx.lineWidth = lineW; ctx.stroke(line) }
        if (!o.player || o.progress >= f1) paint(pal.ink)
        else if (o.progress <= f0) paint(pal.soft)
        else splitPaint(ctx, L, o, L.x + L.w * ((o.progress - f0) / (f1 - f0)), paint)
      }
    }
    if (o.player) drawPlayer(ctx, { x: L.x, y: cy + waveH / 2 + playerH * 0.3, w: L.w, h: playerH * 0.7 }, o, L.unit)
  }
  finishPoster(ctx, L, o, watermark)
}

export function drawPlay(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: ArtPalette) {
  ctx.fillStyle = pal.accent
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = pal.bg
  const s = r * 0.42
  ctx.beginPath(); ctx.moveTo(x - s * 0.7, y - s); ctx.lineTo(x + s * 1.05, y); ctx.lineTo(x - s * 0.7, y + s); ctx.closePath(); ctx.fill()
}

/** A music-player bar under the wave: progress line, times and the three buttons. */
export function drawPlayer(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number }, o: Pick<WaveOptions, 'palette' | 'font' | 'progress' | 'length'>, unit: number) {
  const pal = o.palette
  const font = fontOf(o.font)
  const lw = Math.max(1, unit * 3)
  const lineY = b.y
  ctx.lineCap = 'round'
  ctx.lineWidth = lw
  ctx.strokeStyle = pal.soft
  ctx.beginPath(); ctx.moveTo(b.x, lineY); ctx.lineTo(b.x + b.w, lineY); ctx.stroke()
  const px = b.x + b.w * o.progress
  ctx.strokeStyle = pal.ink
  ctx.beginPath(); ctx.moveTo(b.x, lineY); ctx.lineTo(px, lineY); ctx.stroke()
  ctx.fillStyle = pal.accent
  ctx.beginPath(); ctx.arc(px, lineY, lw * 2.6, 0, Math.PI * 2); ctx.fill()

  const size = Math.max(6, unit * 26)
  ctx.font = `400 ${size}px ${font.body}`
  ctx.fillStyle = rgba(pal.text, 0.75)
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'; ctx.fillText(fmtTime(o.length * o.progress), b.x, lineY + size * 0.8)
  ctx.textAlign = 'right'; ctx.fillText(fmtTime(o.length), b.x + b.w, lineY + size * 0.8)

  const cy = lineY + b.h * 0.62, r = Math.min(b.h * 0.3, unit * 48)
  drawPlay(ctx, b.x + b.w / 2, cy, r, pal)
  ctx.fillStyle = pal.ink
  for (const dir of [-1, 1]) {
    const x = b.x + b.w / 2 + dir * r * 3.2, s = r * 0.42
    ctx.beginPath(); ctx.moveTo(x - dir * s, cy - s); ctx.lineTo(x + dir * s * 0.6, cy); ctx.lineTo(x - dir * s, cy + s); ctx.closePath(); ctx.fill()
    ctx.fillRect(dir > 0 ? x + s * 0.6 : x - s * 0.6 - s * 0.3, cy - s, s * 0.3, s * 2)
  }
}
