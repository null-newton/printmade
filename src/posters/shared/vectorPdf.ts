import type { GState as GStateT, jsPDF } from 'jspdf'
import type { Font, Glyph, PathCommand } from 'opentype.js'
import { BRAND } from '../../lib/brand'

/**
 * Vector PDF export. The posters draw with the canvas 2D API; here they draw into
 * a stand-in context that writes PDF path operators instead of pixels, so lines,
 * shapes and text stay sharp at any size. Text becomes outlines from the same font
 * files the page uses (positions measured by the browser, so the layout matches the
 * preview exactly).
 *
 * A few things stay images inside the PDF, embedded at print resolution:
 * - gradients (soft glows, shading) — they are drawn into a small image patch;
 * - pixel layers a poster builds itself (the milky way, hillshade, sea grids);
 * - characters missing from the poster font (arrows, emoji), drawn by the browser.
 */

// ---------- matrices: [a, b, c, d, e, f] as in canvas setTransform ----------

type M = [number, number, number, number, number, number]
const ID: M = [1, 0, 0, 1, 0, 0]
/** m × t: apply t first (in user space), then m. */
function mul(m: M, t: M): M {
  return [m[0] * t[0] + m[2] * t[1], m[1] * t[0] + m[3] * t[1], m[0] * t[2] + m[2] * t[3], m[1] * t[2] + m[3] * t[3],
    m[0] * t[4] + m[2] * t[5] + m[4], m[1] * t[4] + m[3] * t[5] + m[5]]
}
const lineScale = (m: M) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))

// ---------- paths ----------

const MOVE = 0, LINE = 1, CURVE = 2, CLOSE = 3

/**
 * Path geometry. Points are transformed by `m` as they are added (canvas semantics:
 * the transform at the time of each call counts). The context's own path gets the
 * current transform; a recorded Path2D has m = null and is transformed when painted.
 */
class PathData {
  ops: number[] = []
  pts: number[] = []
  m: M | null = null
  private has = false
  private cx = 0; private cy = 0; private sx = 0; private sy = 0

  /** Append another path's geometry and take over its current point. */
  protected copyFrom(p: PathData) {
    this.ops = this.ops.concat(p.ops); this.pts = this.pts.concat(p.pts)
    this.has = p.has; this.cx = p.cx; this.cy = p.cy; this.sx = p.sx; this.sy = p.sy
  }

  private tx(x: number, y: number): [number, number] {
    const m = this.m
    return m ? [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]] : [x, y]
  }
  private moveDev(X: number, Y: number) { this.ops.push(MOVE); this.pts.push(X, Y); this.cx = this.sx = X; this.cy = this.sy = Y; this.has = true }
  private lineDev(X: number, Y: number) { this.ops.push(LINE); this.pts.push(X, Y); this.cx = X; this.cy = Y }
  private curveDev(a: number, b: number, c: number, d: number, X: number, Y: number) { this.ops.push(CURVE); this.pts.push(a, b, c, d, X, Y); this.cx = X; this.cy = Y }

  moveTo(x: number, y: number) { const [X, Y] = this.tx(x, y); this.moveDev(X, Y) }
  lineTo(x: number, y: number) {
    const [X, Y] = this.tx(x, y)
    if (this.has) this.lineDev(X, Y); else this.moveDev(X, Y)
  }
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number) {
    if (!this.has) this.moveTo(x1, y1)
    const [a, b] = this.tx(x1, y1), [c, d] = this.tx(x2, y2), [X, Y] = this.tx(x, y)
    this.curveDev(a, b, c, d, X, Y)
  }
  quadraticCurveTo(qx: number, qy: number, x: number, y: number) {
    if (!this.has) this.moveTo(qx, qy)
    const [QX, QY] = this.tx(qx, qy), [X, Y] = this.tx(x, y)
    const x0 = this.cx, y0 = this.cy
    this.curveDev(x0 + (2 / 3) * (QX - x0), y0 + (2 / 3) * (QY - y0), X + (2 / 3) * (QX - X), Y + (2 / 3) * (QY - Y), X, Y)
  }
  closePath() {
    if (!this.has) return
    this.ops.push(CLOSE); this.cx = this.sx; this.cy = this.sy
  }
  rect(x: number, y: number, w: number, h: number) {
    this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath()
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false) { this.ellipse(x, y, r, r, 0, a0, a1, ccw) }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false) {
    const TAU = Math.PI * 2
    let sweep: number
    if (!ccw) sweep = a1 - a0 >= TAU ? TAU : ((((a1 - a0) % TAU) + TAU) % TAU)
    else sweep = a0 - a1 >= TAU ? -TAU : -((((a0 - a1) % TAU) + TAU) % TAU)
    const cr = Math.cos(rot), sr = Math.sin(rot)
    const pt = (t: number): [number, number] => {
      const ex = rx * Math.cos(t), ey = ry * Math.sin(t)
      return [x + ex * cr - ey * sr, y + ex * sr + ey * cr]
    }
    const dt = (t: number): [number, number] => {
      const ex = -rx * Math.sin(t), ey = ry * Math.cos(t)
      return [ex * cr - ey * sr, ex * sr + ey * cr]
    }
    const [px, py] = pt(a0)
    this.lineTo(px, py)
    if (sweep === 0) return
    const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9))
    const h = sweep / n, k = (4 / 3) * Math.tan(h / 4)
    for (let i = 0; i < n; i++) {
      const t0 = a0 + h * i, t1 = t0 + h
      const p0 = pt(t0), d0 = dt(t0), p1 = pt(t1), d1 = dt(t1)
      this.bezierCurveTo(p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], p1[0], p1[1])
    }
  }
  roundRect(x: number, y: number, w: number, h: number, radii: number | DOMPointInit | (number | DOMPointInit)[] = 0) {
    const list = (Array.isArray(radii) ? radii : [radii]).map((r) => (typeof r === 'number' ? r : r.x ?? 0))
    const [tl, tr, br, bl] = list.length === 1 ? [list[0], list[0], list[0], list[0]]
      : list.length === 2 ? [list[0], list[1], list[0], list[1]]
      : list.length === 3 ? [list[0], list[1], list[2], list[1]] : list
    const f = Math.min(1, Math.abs(w) / Math.max(1e-9, tl + tr), Math.abs(w) / Math.max(1e-9, bl + br),
      Math.abs(h) / Math.max(1e-9, tl + bl), Math.abs(h) / Math.max(1e-9, tr + br))
    const a = tl * f, b = tr * f, c = br * f, d = bl * f, P = Math.PI
    this.moveTo(x + a, y)
    this.lineTo(x + w - b, y); if (b) this.arc(x + w - b, y + b, b, -P / 2, 0)
    this.lineTo(x + w, y + h - c); if (c) this.arc(x + w - c, y + h - c, c, 0, P / 2)
    this.lineTo(x + d, y + h); if (d) this.arc(x + d, y + h - d, d, P / 2, P)
    this.lineTo(x, y + a); if (a) this.arc(x + a, y + a, a, P, (3 * P) / 2)
    this.closePath()
  }
  arcTo(x1: number, y1: number) { this.lineTo(x1, y1) } // not used by the posters
  /** Points in device space. */
  device(m: M | null): number[] {
    if (!m) return this.pts
    const p = this.pts, out = new Array<number>(p.length)
    for (let i = 0; i < p.length; i += 2) { out[i] = m[0] * p[i] + m[2] * p[i + 1] + m[4]; out[i + 1] = m[1] * p[i] + m[3] * p[i + 1] + m[5] }
    return out
  }
}

/** Stands in for Path2D while a poster draws into the PDF. */
class RecPath extends PathData {
  constructor(from?: RecPath | string) {
    super()
    if (typeof from === 'string') throw new Error('SVG path strings are not supported in the PDF export')
    if (from) this.copyFrom(from)
  }
  addPath(p: RecPath) { this.copyFrom(p) }
}

// ---------- colours, gradients, fonts ----------

const scratch = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 4
  return c.getContext('2d')!
}
let probe: CanvasRenderingContext2D | null = null
const colourCache = new Map<string, [number, number, number, number]>()
function colour(css: string): [number, number, number, number] {
  let c = colourCache.get(css)
  if (c) return c
  probe ??= scratch()
  probe.fillStyle = '#000000'
  probe.fillStyle = css
  const v = String(probe.fillStyle)
  if (v.startsWith('#')) {
    const n = parseInt(v.slice(1, 7), 16)
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255, v.length === 9 ? parseInt(v.slice(7), 16) / 255 : 1]
  } else {
    const p = (/\(([^)]*)\)/.exec(v)?.[1] ?? '0,0,0').split(/[\s,/]+/).filter(Boolean).map(Number)
    c = [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1]
  }
  colourCache.set(css, c)
  return c
}

class VGradient {
  stops: [number, string][] = []
  readonly kind: 'linear' | 'radial'
  readonly args: number[]
  constructor(kind: 'linear' | 'radial', args: number[]) { this.kind = kind; this.args = args }
  addColorStop(offset: number, color: string) { this.stops.push([offset, color]) }
  make(p: CanvasRenderingContext2D) {
    const a = this.args
    const g = this.kind === 'linear' ? p.createLinearGradient(a[0], a[1], a[2], a[3]) : p.createRadialGradient(a[0], a[1], a[2], a[3], a[4], a[5])
    for (const [o, c] of this.stops) g.addColorStop(o, c)
    return g
  }
}
type Style = string | VGradient

/** The poster fonts as files (same faces the page loads from Google Fonts). */
const FONT_FILES: Record<string, Record<number, string>> = {
  'playfair display': { 400: 'PlayfairDisplay-400', 600: 'PlayfairDisplay-600' },
  'cormorant garamond': { 400: 'CormorantGaramond-400', 600: 'CormorantGaramond-600' },
  montserrat: { 400: 'Montserrat-400', 600: 'Montserrat-600' },
  'josefin sans': { 400: 'JosefinSans-400', 600: 'JosefinSans-600' },
  'great vibes': { 400: 'GreatVibes-400' },
  'space mono': { 400: 'SpaceMono-400', 700: 'SpaceMono-700' },
}
const fonts = new Map<string, Font>()
let fontsLoading: Promise<void> | null = null
function loadFonts() {
  fontsLoading ??= (async () => {
    const { parse } = await import('opentype.js')
    const files = Object.values(FONT_FILES).flatMap((w) => Object.values(w))
    await Promise.all(files.map(async (f) => {
      const res = await fetch(`${import.meta.env.BASE_URL}fonts/${f}.ttf`)
      if (res.ok) fonts.set(f, parse(await res.arrayBuffer()))
    }))
  })().catch((e) => { fontsLoading = null; throw e })
  return fontsLoading
}
/** CSS font matching: the nearest weight on the side the request leans to. */
function pickWeight(have: number[], want: number) {
  const up = have.filter((w) => w >= want).sort((a, b) => a - b), down = have.filter((w) => w < want).sort((a, b) => b - a)
  if (want > 500) return up[0] ?? down[0]
  if (want < 400) return down[0] ?? up[0]
  return have.includes(want) ? want : (up.find((w) => w <= 500) ?? down[0] ?? up[0])
}
interface FontSpec { font: Font | null; size: number }
const specCache = new Map<string, FontSpec>()
function fontSpec(css: string, normalized: string): FontSpec {
  let s = specCache.get(css)
  if (s) return s
  const m = /^(.*?)([\d.]+)px(?:\/\S+)?\s+(.+)$/.exec(normalized)
  if (!m) { s = { font: null, size: 10 }; specCache.set(css, s); return s }
  const pre = m[1].trim().split(/\s+/)
  const italic = pre.includes('italic') || pre.includes('oblique')
  const num = pre.map(Number).find((n) => Number.isFinite(n) && n >= 1 && n <= 1000)
  const weight = num ?? (pre.includes('bold') ? 700 : 400)
  const family = m[3].split(',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase()
  const files = FONT_FILES[family]
  let font: Font | null = null
  if (files && !italic) {
    const w = pickWeight(Object.keys(files).map(Number), weight)
    font = fonts.get(files[w]) ?? null
  }
  s = { font, size: Number(m[2]) }
  specCache.set(css, s)
  return s
}

/**
 * Glyph outlines for a run of text, y down, starting at (0, 0). opentype.js's shaping
 * throws on some fonts (Great Vibes and Space Mono use GSUB lookups it doesn't support),
 * so those fall back to plain glyph-by-glyph layout with kerning.
 */
const unshaped = new WeakSet<Font>()
function outline(font: Font, text: string, size: number): { commands: PathCommand[]; advance: number } {
  if (!unshaped.has(font)) {
    try { return { commands: font.getPath(text, 0, 0, size).commands, advance: font.getAdvanceWidth(text, size) } }
    catch { unshaped.add(font) }
  }
  const scale = size / font.unitsPerEm
  const commands: PathCommand[] = []
  let x = 0
  let prev: Glyph | null = null
  for (const ch of text) {
    const g = font.charToGlyph(ch)
    if (prev) x += font.getKerningValue(prev, g) * scale
    commands.push(...g.getPath(x, 0, size).commands)
    x += (g.advanceWidth ?? 0) * scale
    prev = g
  }
  return { commands, advance: x }
}

// ---------- the context ----------

const STATE_KEYS = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'globalAlpha',
  'font', 'textAlign', 'textBaseline', 'imageSmoothingEnabled', 'imageSmoothingQuality'] as const
type Saved = Record<(typeof STATE_KEYS)[number], unknown> & { m: M; dash: number[] }

/** Image patches stay below this many pixels (Safari's canvas limit is ~16.7M). */
const PATCH_MAX = 8_000_000
const fmt = (v: number) => { const r = Math.round(v * 100) / 100; return r === 0 ? '0' : String(r) }

export class PdfContext {
  readonly isVector = true
  readonly canvas: { width: number; height: number }

  fillStyle: Style = '#000000'
  strokeStyle: Style = '#000000'
  lineWidth = 1
  lineCap: CanvasLineCap = 'butt'
  lineJoin: CanvasLineJoin = 'miter'
  miterLimit = 10
  lineDashOffset = 0
  globalAlpha = 1
  font = '10px sans-serif'
  textAlign: CanvasTextAlign = 'start'
  textBaseline: CanvasTextBaseline = 'alphabetic'
  imageSmoothingEnabled = true
  imageSmoothingQuality: ImageSmoothingQuality = 'low'
  // accepted and ignored (the posters don't use them)
  globalCompositeOperation = 'source-over'
  shadowBlur = 0; shadowColor = 'transparent'; shadowOffsetX = 0; shadowOffsetY = 0
  filter = 'none'; direction: CanvasDirection = 'ltr'; fontKerning = 'auto'; letterSpacing = '0px'

  private m: M = [...ID]
  private dash: number[] = []
  private path = new PathData()
  private stack: Saved[] = []
  private out: string[] = []
  private gs = new Map<string, string>()
  private cur: { fill?: string; stroke?: string; alpha?: string; line?: string } = {}
  private measurer = scratch()
  private images = 0

  private doc: jsPDF
  private GState: typeof GStateT
  private paper: { w: number; h: number }

  constructor(doc: jsPDF, GState: typeof GStateT, paper: { w: number; h: number }, width: number, height: number) {
    this.doc = doc; this.GState = GState; this.paper = paper
    this.canvas = { width, height }
    this.path.m = this.m
  }

  // device px → PDF points (origin bottom left)
  private get kx() { return (this.paper.w / this.canvas.width) * (72 / 25.4) }
  private get ky() { return (this.paper.h / this.canvas.height) * (72 / 25.4) }
  private get hpt() { return this.paper.h * (72 / 25.4) }

  // ----- state -----
  save() {
    const s = { m: this.m, dash: this.dash } as Saved
    for (const k of STATE_KEYS) s[k] = this[k]
    this.stack.push(s)
    this.out.push('q')
  }
  restore() {
    const s = this.stack.pop()
    if (!s) return
    for (const k of STATE_KEYS) (this as unknown as Record<string, unknown>)[k] = s[k]
    this.m = s.m; this.dash = s.dash; this.path.m = this.m
    this.out.push('Q')
    this.cur = {}
  }
  setLineDash(d: number[]) { this.dash = d.length % 2 ? [...d, ...d] : [...d] }
  getLineDash() { return [...this.dash] }

  // ----- transforms -----
  private setM(m: M) { this.m = m; this.path.m = m }
  translate(x: number, y: number) { this.setM(mul(this.m, [1, 0, 0, 1, x, y])) }
  scale(x: number, y: number) { this.setM(mul(this.m, [x, 0, 0, y, 0, 0])) }
  rotate(a: number) { const c = Math.cos(a), s = Math.sin(a); this.setM(mul(this.m, [c, s, -s, c, 0, 0])) }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) { this.setM(mul(this.m, [a, b, c, d, e, f])) }
  setTransform(a: number | DOMMatrix2DInit = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
    if (typeof a === 'object') this.setM([a.a ?? 1, a.b ?? 0, a.c ?? 0, a.d ?? 1, a.e ?? 0, a.f ?? 0])
    else this.setM([a, b, c, d, e, f])
  }
  resetTransform() { this.setM([...ID]) }
  getTransform() { return new DOMMatrix(this.m) }

  // ----- path building -----
  beginPath() { this.path = new PathData(); this.path.m = this.m }
  moveTo(x: number, y: number) { this.path.moveTo(x, y) }
  lineTo(x: number, y: number) { this.path.lineTo(x, y) }
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number) { this.path.bezierCurveTo(a, b, c, d, x, y) }
  quadraticCurveTo(a: number, b: number, x: number, y: number) { this.path.quadraticCurveTo(a, b, x, y) }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean) { this.path.arc(x, y, r, a0, a1, ccw) }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) { this.path.ellipse(x, y, rx, ry, rot, a0, a1, ccw) }
  rect(x: number, y: number, w: number, h: number) { this.path.rect(x, y, w, h) }
  roundRect(x: number, y: number, w: number, h: number, r?: number | DOMPointInit | (number | DOMPointInit)[]) { this.path.roundRect(x, y, w, h, r) }
  arcTo(x1: number, y1: number) { this.path.arcTo(x1, y1) }
  closePath() { this.path.closePath() }

  // ----- painting -----
  private target(a?: unknown, b?: unknown): [PathData, M | null, boolean] {
    if (a instanceof PathData) return [a, a === this.path ? null : this.m, b === 'evenodd']
    if (a && typeof a === 'object') throw new Error('PDF export: a native Path2D reached the vector context')
    return [this.path, null, a === 'evenodd']
  }
  fill(a?: unknown, b?: unknown) { const [p, m, eo] = this.target(a, b); this.paint(p, m, 'fill', eo) }
  stroke(a?: unknown) { const [p, m] = this.target(a); this.paint(p, m, 'stroke', false) }
  clip(a?: unknown, b?: unknown) {
    const [p, m, eo] = this.target(a, b)
    this.out.push(p.ops.length ? `${this.pathOps(p, m)} ${eo ? 'W*' : 'W'} n` : '0 0 m W n')
  }
  fillRect(x: number, y: number, w: number, h: number) { const p = this.tmp(); p.rect(x, y, w, h); this.paint(p, null, 'fill', false) }
  strokeRect(x: number, y: number, w: number, h: number) { const p = this.tmp(); p.rect(x, y, w, h); this.paint(p, null, 'stroke', false) }
  clearRect(x: number, y: number, w: number, h: number) {
    const keep = [this.fillStyle, this.globalAlpha] as const
    this.fillStyle = '#ffffff'; this.globalAlpha = 1
    this.fillRect(x, y, w, h)
    ;[this.fillStyle, this.globalAlpha] = keep
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number) { return new VGradient('linear', [x0, y0, x1, y1]) }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) { return new VGradient('radial', [x0, y0, r0, x1, y1, r1]) }

  private tmp() { const p = new PathData(); p.m = this.m; return p }

  private pathOps(p: PathData, m: M | null) {
    const pts = p.device(m), kx = this.kx, ky = this.ky, H = this.hpt
    const X = (i: number) => fmt(pts[i] * kx), Y = (i: number) => fmt(H - pts[i + 1] * ky)
    const s: string[] = []
    let j = 0
    for (const op of p.ops) {
      if (op === MOVE) { s.push(`${X(j)} ${Y(j)} m`); j += 2 }
      else if (op === LINE) { s.push(`${X(j)} ${Y(j)} l`); j += 2 }
      else if (op === CURVE) { s.push(`${X(j)} ${Y(j)} ${X(j + 2)} ${Y(j + 2)} ${X(j + 4)} ${Y(j + 4)} c`); j += 6 }
      else s.push('h')
    }
    return s.join(' ')
  }

  private alpha(a: number) {
    const key = a.toFixed(3)
    if (this.cur.alpha === key) return
    let id = this.gs.get(key)
    if (!id) {
      const g = new this.GState({ opacity: a, 'stroke-opacity': a })
      this.doc.addGState(`pm-${key}`, g)
      id = (g as unknown as { id: string }).id
      this.gs.set(key, id)
    }
    this.out.push(`/${id} gs`)
    this.cur.alpha = key
  }

  private lineState() {
    const k = lineScale(this.m) * this.kx
    const dash = this.dash.some((d) => d > 0) ? `[${this.dash.map((d) => fmt(d * k)).join(' ')}] ${fmt(this.lineDashOffset * k)} d` : '[] 0 d'
    const s = `${fmt(this.lineWidth * k)} w ${({ butt: 0, round: 1, square: 2 })[this.lineCap]} J ${({ miter: 0, round: 1, bevel: 2 })[this.lineJoin]} j ${fmt(this.miterLimit)} M ${dash}`
    if (this.cur.line !== s) { this.out.push(s); this.cur.line = s }
  }

  private paint(p: PathData, m: M | null, mode: 'fill' | 'stroke', eo: boolean) {
    if (!p.ops.length) return
    const style = mode === 'fill' ? this.fillStyle : this.strokeStyle
    if (style instanceof VGradient) { this.rasterPath(p, m, mode, eo, style); return }
    const [r, g, b, a0] = colour(style)
    const a = a0 * this.globalAlpha
    if (a <= 0) return
    this.alpha(a)
    const c = `${fmt(r / 255)} ${fmt(g / 255)} ${fmt(b / 255)} ${mode === 'fill' ? 'rg' : 'RG'}`
    if (this.cur[mode] !== c) { this.out.push(c); this.cur[mode] = c }
    if (mode === 'stroke') this.lineState()
    this.out.push(`${this.pathOps(p, m)} ${mode === 'fill' ? (eo ? 'f*' : 'f') : 'S'}`)
  }

  // ----- image patches -----

  private flush() {
    if (this.out.length) { (this.doc.internal as unknown as { write: (s: string) => void }).write(this.out.join('\n')); this.out = [] }
  }

  /** Put a canvas onto the page over the device-space rectangle (dx, dy, dw, dh). */
  private image(c: HTMLCanvasElement, dx: number, dy: number, dw: number, dh: number) {
    this.alpha(this.globalAlpha)
    this.flush()
    const mx = this.paper.w / this.canvas.width, my = this.paper.h / this.canvas.height
    this.doc.addImage(c, 'PNG', dx * mx, dy * my, dw * mx, dh * my, `pm-img-${this.images++}`, 'FAST')
  }

  /** Let the browser paint something into an image patch covering the device box. */
  private raster(box: [number, number, number, number], scale: number, paint: (p: CanvasRenderingContext2D, base: M) => void) {
    const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1]))
    const x1 = Math.min(this.canvas.width, Math.ceil(box[2])), y1 = Math.min(this.canvas.height, Math.ceil(box[3]))
    if (x1 <= x0 || y1 <= y0) return
    const bw = x1 - x0, bh = y1 - y0
    const k = Math.min(scale, Math.sqrt(PATCH_MAX / (bw * bh)))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bw * k)); c.height = Math.max(1, Math.round(bh * k))
    const p = c.getContext('2d')!
    paint(p, [c.width / bw, 0, 0, c.height / bh, -x0 * (c.width / bw), -y0 * (c.height / bh)])
    this.image(c, x0, y0, bw, bh)
  }

  private rasterPath(p: PathData, m: M | null, mode: 'fill' | 'stroke', eo: boolean, g: VGradient) {
    const pts = p.device(m)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = 0; i < pts.length; i += 2) {
      x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1])
    }
    const pad = mode === 'stroke' ? this.lineWidth * lineScale(this.m) + 2 : 2
    this.raster([x0 - pad, y0 - pad, x1 + pad, y1 + pad], 1, (q, base) => {
      q.setTransform(...base)
      q.beginPath()
      let j = 0
      for (const op of p.ops) {
        if (op === MOVE) { q.moveTo(pts[j], pts[j + 1]); j += 2 }
        else if (op === LINE) { q.lineTo(pts[j], pts[j + 1]); j += 2 }
        else if (op === CURVE) { q.bezierCurveTo(pts[j], pts[j + 1], pts[j + 2], pts[j + 3], pts[j + 4], pts[j + 5]); j += 6 }
        else q.closePath()
      }
      q.setTransform(...mul(base, this.m))
      if (mode === 'fill') { q.fillStyle = g.make(q); q.fill(eo ? 'evenodd' : 'nonzero') }
      else {
        q.strokeStyle = g.make(q)
        q.lineWidth = this.lineWidth; q.lineCap = this.lineCap; q.lineJoin = this.lineJoin; q.miterLimit = this.miterLimit
        q.setLineDash(this.dash); q.lineDashOffset = this.lineDashOffset
        q.stroke()
      }
    })
  }

  drawImage(img: CanvasImageSource, ...a: number[]) {
    const iw = (img as HTMLCanvasElement).width, ih = (img as HTMLCanvasElement).height
    let [sx, sy, sw, sh] = [0, 0, iw, ih]
    let dx: number, dy: number, dw: number, dh: number
    if (a.length >= 8) [sx, sy, sw, sh, dx, dy, dw, dh] = a
    else if (a.length >= 4) [dx, dy, dw, dh] = a
    else { [dx, dy] = a; dw = iw; dh = ih }
    if (!sw || !sh || !dw || !dh) return
    const m = this.m
    const corners = [[dx, dy], [dx + dw, dy], [dx, dy + dh], [dx + dw, dy + dh]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]])
    const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1])
    const box: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    // resample to about print resolution with the browser's smoothing (PDF viewers often don't smooth)
    this.raster(box, 1, (q, base) => {
      q.imageSmoothingEnabled = this.imageSmoothingEnabled
      q.imageSmoothingQuality = 'high'
      q.setTransform(...mul(base, m))
      q.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
    })
  }

  // ----- text -----

  measureText(text: string) {
    const q = this.measurer
    q.font = this.font; q.textAlign = this.textAlign; q.textBaseline = this.textBaseline
    return q.measureText(text)
  }
  fillText(text: string, x: number, y: number, maxWidth?: number) { this.text(String(text), x, y, maxWidth, 'fill') }
  strokeText(text: string, x: number, y: number, maxWidth?: number) { this.text(String(text), x, y, maxWidth, 'stroke') }

  private text(text: string, x: number, y: number, maxWidth: number | undefined, mode: 'fill' | 'stroke') {
    if (!text) return
    const q = this.measurer
    q.font = this.font
    q.textAlign = 'left'
    const spec = fontSpec(this.font, q.font)
    // the baseline the poster asked for, as an offset from the alphabetic one
    q.textBaseline = 'alphabetic'
    const aAlpha = q.measureText(text).fontBoundingBoxAscent
    q.textBaseline = this.textBaseline
    const aReq = q.measureText(text).fontBoundingBoxAscent
    q.textBaseline = 'alphabetic'
    const yb = y - aReq + aAlpha
    const total = q.measureText(text).width
    const sx = maxWidth !== undefined && total > maxWidth && maxWidth > 0 ? maxWidth / total : 1
    const w = total * sx
    const al = this.textAlign
    const x0 = al === 'center' ? x - w / 2 : al === 'right' || al === 'end' ? x - w : x

    // runs of characters the font has (vector) and doesn't have (browser-drawn)
    const chars = Array.from(text)
    const has = (ch: string) => !!spec.font && (/\s/.test(ch) || spec.font.charToGlyphIndex(ch) > 0)
    let i = 0
    while (i < chars.length) {
      const ok = has(chars[i])
      let j = i
      while (j < chars.length && has(chars[j]) === ok) j++
      const run = chars.slice(i, j).join('')
      const before = chars.slice(0, i).join('')
      const offset = before ? q.measureText(before).width * sx : 0
      let drawn = false
      if (ok) {
        try { this.vectorRun(run, spec, x0 + offset, yb, sx, mode); drawn = true }
        catch (e) { console.warn('PDF export: text drawn as an image instead', run, e) }
      }
      if (!drawn) this.rasterRun(run, x0 + offset, yb, sx, mode)
      i = j
    }
  }

  private vectorRun(run: string, spec: FontSpec, x: number, yb: number, sx: number, mode: 'fill' | 'stroke') {
    if (!run.trim()) return
    const { commands, advance } = outline(spec.font!, run, spec.size)
    const want = this.measurer.measureText(run).width
    const k = (advance > 0 ? want / advance : 1) * sx
    const p = new PathData()
    p.m = mul(this.m, [k, 0, 0, 1, x, yb])
    for (const c of commands) {
      if (c.type === 'M') p.moveTo(c.x, c.y)
      else if (c.type === 'L') p.lineTo(c.x, c.y)
      else if (c.type === 'C') p.bezierCurveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y)
      else if (c.type === 'Q') p.quadraticCurveTo(c.x1, c.y1, c.x, c.y)
      else p.closePath()
    }
    this.paint(p, null, mode, false)
  }

  private rasterRun(run: string, x: number, yb: number, sx: number, mode: 'fill' | 'stroke') {
    const q = this.measurer
    const mt = q.measureText(run)
    const pad = (mt.fontBoundingBoxAscent + mt.fontBoundingBoxDescent) * 0.15 + (mode === 'stroke' ? this.lineWidth : 0)
    const tm = mul(this.m, [sx, 0, 0, 1, x, yb])
    const corners = [[-mt.actualBoundingBoxLeft - pad, -mt.actualBoundingBoxAscent - pad], [mt.actualBoundingBoxRight + pad, mt.actualBoundingBoxDescent + pad],
      [-mt.actualBoundingBoxLeft - pad, mt.actualBoundingBoxDescent + pad], [mt.actualBoundingBoxRight + pad, -mt.actualBoundingBoxAscent - pad]]
      .map(([u, v]) => [tm[0] * u + tm[2] * v + tm[4], tm[1] * u + tm[3] * v + tm[5]])
    const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1])
    const style = mode === 'fill' ? this.fillStyle : this.strokeStyle
    this.raster([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 2, (p, base) => {
      p.setTransform(...mul(base, tm))
      p.font = this.font; p.textAlign = 'left'; p.textBaseline = 'alphabetic'
      const s = style instanceof VGradient ? style.make(p) : style
      if (mode === 'fill') { p.fillStyle = s; p.fillText(run, 0, 0) }
      else { p.strokeStyle = s; p.lineWidth = this.lineWidth; p.lineJoin = this.lineJoin; p.strokeText(run, 0, 0) }
    })
  }

  /** Close what the poster left open and hand the content to the PDF. */
  finish() {
    while (this.stack.length) this.restore()
    this.flush()
  }
}

/** Whether a 2D context is the PDF stand-in (cached raster layers are skipped for it). */
export const isVectorContext = (ctx: unknown): ctx is PdfContext => !!ctx && (ctx as PdfContext).isVector === true

interface VectorPdfOptions {
  draw: (canvas: HTMLCanvasElement, w: number, h: number) => void
  paper: { w: number; h: number }
  dpi: number
  title: string
}

/**
 * Draw a poster as a vector PDF. `draw` is the poster's ordinary canvas renderer;
 * it is called once with a stand-in canvas whose context writes PDF.
 */
export async function renderVectorPdf(o: VectorPdfOptions) {
  const [{ jsPDF, GState }] = await Promise.all([import('jspdf'), loadFonts()])
  // the same drawing size as the PNG export, so line minimums and pixel layers match it
  let pw = (o.paper.w / 25.4) * o.dpi, ph = (o.paper.h / 25.4) * o.dpi
  const MAX = 14_000_000
  if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
  const doc = new jsPDF({ unit: 'mm', format: [o.paper.w, o.paper.h], orientation: o.paper.w > o.paper.h ? 'landscape' : 'portrait', compress: true })
  doc.setProperties({ title: o.title, creator: BRAND.name })
  const ctx = new PdfContext(doc, GState, o.paper, Math.round(pw), Math.round(ph))
  const canvas = {
    get width() { return ctx.canvas.width }, set width(v: number) { ctx.canvas.width = v },
    get height() { return ctx.canvas.height }, set height(v: number) { ctx.canvas.height = v },
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement
  const RealPath2D = globalThis.Path2D
  globalThis.Path2D = RecPath as unknown as typeof Path2D
  try { o.draw(canvas, pw, ph) } finally { globalThis.Path2D = RealPath2D }
  ctx.finish()
  return doc
}

/**
 * Download the poster as a vector PDF. Should the vector drawing fail, the PDF is
 * made from a print-resolution image instead, so the download always happens.
 */
export async function downloadVectorPdf(o: VectorPdfOptions & { fileName: string }) {
  let doc: jsPDF
  try {
    doc = await renderVectorPdf(o)
  } catch (e) {
    console.error('Vector PDF export failed; using an image PDF instead', e)
    doc = await renderImagePdf(o)
  }
  doc.save(`${o.fileName}.pdf`)
}

/**
 * The poster as a print-ready PDF blob (vector, or an image PDF should that fail), for
 * print orders. With `bleed` (mm per side) the page grows by that much on every side.
 */
export async function renderPrintPdf(o: VectorPdfOptions & { bleed?: number }): Promise<Blob> {
  let doc: jsPDF
  try {
    doc = await renderVectorPdf(o)
  } catch (e) {
    console.error('Vector PDF for the print file failed; using an image PDF instead', e)
    doc = await renderImagePdf(o)
  }
  if (!o.bleed) return doc.output('blob')
  return new Blob([await addBleed(doc.output('arraybuffer'), o.bleed) as BlobPart], { type: 'application/pdf' })
}

/**
 * Grow a one-page PDF by `bleed` mm on each side. The bleed is filled with the design
 * itself, stretched to the larger page, and the design is placed on top at its own size,
 * so the printer's trim lands on the original edge whatever the background is.
 */
async function addBleed(pdf: ArrayBuffer, bleed: number): Promise<Uint8Array> {
  const { PDFDocument, rgb } = await import('pdf-lib')
  const src = await PDFDocument.load(pdf)
  const out = await PDFDocument.create()
  out.setTitle(src.getTitle() ?? ''); out.setCreator(src.getCreator() ?? BRAND.name)
  const [page] = await out.embedPdf(src, [0])
  const b = (bleed / 25.4) * 72
  const W = page.width + 2 * b, H = page.height + 2 * b
  const p = out.addPage([W, H])
  p.drawPage(page, { x: 0, y: 0, width: W, height: H })
  p.drawRectangle({ x: b, y: b, width: page.width, height: page.height, color: rgb(1, 1, 1) })
  p.drawPage(page, { x: b, y: b, width: page.width, height: page.height })
  return out.save()
}

async function renderImagePdf(o: VectorPdfOptions) {
  const { jsPDF } = await import('jspdf')
  let pw = (o.paper.w / 25.4) * o.dpi, ph = (o.paper.h / 25.4) * o.dpi
  const MAX = 14_000_000
  if (pw * ph > MAX) { const s = Math.sqrt(MAX / (pw * ph)); pw *= s; ph *= s }
  const canvas = document.createElement('canvas')
  o.draw(canvas, pw, ph)
  const doc = new jsPDF({ unit: 'mm', format: [o.paper.w, o.paper.h], orientation: o.paper.w > o.paper.h ? 'landscape' : 'portrait', compress: true })
  doc.setProperties({ title: o.title, creator: BRAND.name })
  doc.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, o.paper.w, o.paper.h, undefined, 'FAST')
  return doc
}
