import { artLayout, begin, finishPoster, type ArtPalette } from '../personal/art'

export interface PrintShape {
  /** traced lines in grid coordinates */
  lines: number[][]
  w: number; h: number
}

export interface FingerOptions {
  prints: PrintShape[]
  /** ridges as filled bands rather than lines */
  filled: boolean
  /** clip to the oval of a fingertip */
  oval: boolean
  weight: number
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

function drawPrint(ctx: CanvasRenderingContext2D, p: PrintShape, cx: number, cy: number, k: number, angle: number, color: string, o: FingerOptions, lw: number, slim = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)
  if (o.oval) {
    // a fingertip: a little fuller at the top
    const rx = p.w * k * 0.49 * slim, ry = p.h * k * 0.49
    ctx.beginPath()
    ctx.moveTo(0, -ry)
    ctx.bezierCurveTo(rx * 0.56, -ry, rx, -ry * 0.62, rx, -ry * 0.05)
    ctx.bezierCurveTo(rx, ry * 0.55, rx * 0.55, ry, 0, ry)
    ctx.bezierCurveTo(-rx * 0.55, ry, -rx, ry * 0.55, -rx, -ry * 0.05)
    ctx.bezierCurveTo(-rx, -ry * 0.62, -rx * 0.56, -ry, 0, -ry)
    ctx.closePath()
    ctx.clip()
  }
  ctx.beginPath()
  for (const l of p.lines) {
    for (let i = 0; i < l.length; i += 2) {
      const x = (l[i] - p.w / 2) * k, y = (l[i + 1] - p.h / 2) * k
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    if (o.filled) ctx.closePath()
  }
  if (o.filled) { ctx.fillStyle = color; ctx.fill('evenodd') }
  else { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke() }
  ctx.restore()
}

export function renderFinger(canvas: HTMLCanvasElement, width: number, height: number, o: FingerOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  if (o.prints.length === 1) {
    const p = o.prints[0]
    const k = Math.min((L.w * 0.86) / p.w, (L.h * 0.94) / p.h)
    drawPrint(ctx, p, L.cx, L.cy, k, 0, pal.ink, o, Math.max(0.6, k * (0.25 + 0.9 * o.weight)))
  } else if (o.prints.length >= 2) {
    // two prints leaning together into a heart
    const [a, b] = o.prints
    // two slim tips leaning out at the top and meeting at the bottom
    const S = Math.min(L.w, L.h * 1.1)
    const k = (S * 0.62) / Math.max(a.h, b.h)
    const lw = Math.max(0.6, k * (0.25 + 0.9 * o.weight))
    drawPrint(ctx, a, L.cx - S * 0.165, L.cy, k, -0.68, pal.ink, o, lw, 0.8)
    drawPrint(ctx, b, L.cx + S * 0.165, L.cy, k, 0.68, pal.accent, o, lw, 0.8)
  }
  finishPoster(ctx, L, o, watermark)
}
