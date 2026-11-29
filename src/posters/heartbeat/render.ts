import { rgba } from '../star-map/render'
import { artLayout, begin, finishPoster, type ArtPalette } from '../personal/art'

export type Style = 'line' | 'heart' | 'monitor' | 'circle'

export interface HeartOptions {
  /** the trace, 0 = baseline, 1 ≈ the R wave */
  values: number[]
  /** seconds the trace covers (sets the grid of the monitor style) */
  seconds: number
  style: Style
  /** share of the width left flat before and after the beats, each side (line styles) */
  lead: number
  height: number
  weight: number
  /** a filled heart in the middle of the circle style */
  heartMark: boolean
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

/** The classic heart curve, as points around (0, 0) with the tip at (0, 0) and the top at y = −1. */
function heartCurve(n: number): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = -Math.PI + (2 * Math.PI * i) / n
    const x = 16 * Math.sin(t) ** 3
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    pts.push([x / 29, -(y + 17) / 29])
  }
  return pts
}

/** A heart of height `size` centred on (x, y), as the current path. */
export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath()
  heartCurve(90).forEach(([hx, hy], i) => (i ? ctx.lineTo(x + hx * size, y + (hy + 0.5) * size) : ctx.moveTo(x + hx * size, y + (hy + 0.5) * size)))
  ctx.closePath()
}

export function fillHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color
  heartPath(ctx, x, y, size)
  ctx.fill()
}

export function renderHeart(canvas: HTMLCanvasElement, width: number, height: number, o: HeartOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const n = o.values.length
  const lineW = Math.max(1, L.unit * (1.5 + 8 * o.weight))
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (o.style === 'circle') {
    const R = Math.min(L.w, L.h) / 2
    const amp = R * (0.12 + 0.26 * o.height)
    const r0 = R - amp * 1.05
    ctx.strokeStyle = pal.ink
    ctx.lineWidth = lineW
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
      const v = o.values[i % n]
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2
      const r = r0 + v * amp
      const x = L.cx + Math.cos(a) * r, y = L.cy + Math.sin(a) * r
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    ctx.closePath()
    ctx.stroke()
    if (o.heartMark) fillHeart(ctx, L.cx, L.cy, r0 * 0.62, pal.accent)
  } else {
    const amp = Math.min(L.h * 0.42, L.w * (0.1 + 0.3 * o.height))
    const base = L.cy + amp * 0.3
    const lead = L.w * o.lead
    const x0 = L.x + lead, x1 = L.x + L.w - lead
    const heartW = o.style === 'heart' ? Math.min(amp * 1.5, (x1 - x0) * 0.4) : 0
    if (o.style === 'monitor') {
      // ECG paper: small squares of 0.04 s, large ones of 0.2 s
      const pxPerS = (x1 - x0) / Math.max(0.1, o.seconds)
      const small = pxPerS * 0.04
      const big = small * 5
      const top = L.y, bottom = L.y + L.h
      ctx.save()
      ctx.beginPath(); ctx.rect(L.x, top, L.w, L.h); ctx.clip()
      for (const [pitch, alpha, w] of [[small, 0.16, 0.6], [big, 0.34, 1.2]] as const) {
        if (pitch < L.unit * 3) continue
        ctx.strokeStyle = rgba(pal.accent, alpha)
        ctx.lineWidth = Math.max(0.5, L.unit * w)
        ctx.beginPath()
        for (let x = x0 - Math.ceil((x0 - L.x) / pitch) * pitch; x <= L.x + L.w; x += pitch) { ctx.moveTo(x, top); ctx.lineTo(x, bottom) }
        for (let y = base - Math.ceil((base - top) / pitch) * pitch; y <= bottom; y += pitch) { ctx.moveTo(L.x, y); ctx.lineTo(L.x + L.w, y) }
        ctx.stroke()
      }
      ctx.restore()
      ctx.strokeStyle = rgba(pal.accent, 0.5)
      ctx.lineWidth = Math.max(1, L.unit * 1.4)
      ctx.strokeRect(L.x, top, L.w, L.h)
    }
    const traceW = x1 - x0 - heartW
    const half = Math.floor(n / 2)
    ctx.strokeStyle = pal.ink
    ctx.lineWidth = lineW
    ctx.beginPath()
    ctx.moveTo(L.x, base)
    const at = (i: number, offset: number) => [x0 + offset + (i / Math.max(1, n - 1)) * traceW, base - o.values[i] * amp] as const
    if (o.style === 'heart') {
      // the line runs through its first beats, draws a heart and carries on
      for (let i = 0; i < half; i++) { const [x, y] = at(i, 0); ctx.lineTo(x, y) }
      const hx = x0 + (half / Math.max(1, n - 1)) * traceW + heartW / 2
      ctx.lineTo(hx, base)
      for (const [px, py] of heartCurve(140)) ctx.lineTo(hx + px * heartW * 0.94, base + py * heartW * 0.88)
      for (let i = half; i < n; i++) { const [x, y] = at(i, heartW); ctx.lineTo(x, y) }
    } else {
      for (let i = 0; i < n; i++) { const [x, y] = at(i, 0); ctx.lineTo(x, y) }
    }
    ctx.lineTo(L.x + L.w, base)
    ctx.stroke()
  }
  finishPoster(ctx, L, o, watermark)
}
