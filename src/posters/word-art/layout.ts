import { mercX, mercY } from '../map/geo'
import { hash128, rng } from '../personal/art'

/**
 * Word art: words packed into a shape (a cloud) or a story flowed line by line
 * through it. Everything is laid out in "layout units": the artwork box is 1000
 * wide and 1000 × h/w tall, so a design looks the same in the preview and in a
 * print-size export. A raster mask of the shape (one cell = CELL units) answers
 * "is this inside, and is it still free?".
 */

export type ShapeId = 'heart' | 'circle' | 'star' | 'house' | 'letters' | 'place'

/** A shape in its own coordinates, 0…w by 0…h: polygon rings (x, y, x, y, …) or a piece of text. */
export type Geom =
  | { kind: 'poly'; rings: number[][]; w: number; h: number }
  | { kind: 'text'; text: string; font: string; w: number; h: number; ascent: number }

const ring = (n: number, f: (t: number) => [number, number]) => {
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(...f((i / n) * Math.PI * 2))
  return out
}

/** Shift and measure rings so they start at 0, 0. */
function normalise(rings: number[][]): Geom {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of rings) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]) }
  return { kind: 'poly', rings: rings.map((r) => r.map((v, i) => v - (i % 2 ? y0 : x0))), w: x1 - x0 || 1, h: y1 - y0 || 1 }
}

const BUILT_IN: Record<'heart' | 'circle' | 'star' | 'house', () => Geom> = {
  heart: () => normalise([ring(240, (t) => [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))])]),
  circle: () => normalise([ring(180, (t) => [Math.cos(t), Math.sin(t)])]),
  star: () => normalise([ring(10, (t) => { const r = Math.round(t / (Math.PI / 5)) % 2 ? 0.45 : 1; return [r * Math.sin(t), -r * Math.cos(t)] })]),
  house: () => normalise([[0, 0.42, 0.5, 0, 1, 0.42, 0.88, 0.42, 0.88, 1, 0.12, 1, 0.12, 0.42]]),
}

const measureCanvas = typeof document === 'undefined' ? null : document.createElement('canvas')
const mctx = () => measureCanvas!.getContext('2d')!

export function shapeGeom(shape: ShapeId, o: { letters: string; font: string; weight: number; place: number[][] | null }): Geom | null {
  if (shape === 'letters') {
    const text = o.letters.trim() || '&'
    const font = `${o.weight} 1000px ${o.font}`
    const c = mctx()
    c.font = font
    const m = c.measureText(text)
    const ascent = m.actualBoundingBoxAscent, h = ascent + m.actualBoundingBoxDescent
    return { kind: 'text', text, font, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width, h: h || 700, ascent }
  }
  if (shape === 'place') return o.place ? placeGeom(o.place) : null
  return BUILT_IN[shape]()
}

/** Lon/lat outline rings → a Web Mercator shape (north up), with crumbs of islands dropped. */
function placeGeom(rings: number[][]): Geom | null {
  const lons = rings.flatMap((r) => r.filter((_, i) => i % 2 === 0))
  if (!lons.length) return null
  // across the date line (Fiji, Chukotka): move the western half east
  const wrap = Math.max(...lons) - Math.min(...lons) > 180
  const proj = rings.map((r) => r.map((v, i) => (i % 2 ? -mercY(v) : mercX(wrap && v < 0 ? v + 360 : v))))
  const extent = (r: number[]) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]) }
    return { w: x1 - x0, h: y1 - y0 }
  }
  const all = extent(proj.flat())
  const kept = proj.filter((r) => { const e = extent(r); return e.w * e.h > all.w * all.h * 0.0004 })
  return normalise(kept.length ? kept : proj)
}

// ---------- the mask ----------

export const CELL = 2.5

export interface Fit { s: number; ox: number; oy: number }

/** Where the shape sits in a box of `bw` × `bh` layout units (centred, kept in proportion). */
export function fitShape(g: Geom, bw: number, bh: number): Fit {
  const s = Math.min(bw / g.w, bh / g.h) * 0.985
  return { s, ox: (bw - g.w * s) / 2, oy: (bh - g.h * s) / 2 }
}

/** Draw the shape's path (poly) or text into ctx, in layout units. */
export function traceShape(ctx: CanvasRenderingContext2D, g: Geom, f: Fit) {
  if (g.kind !== 'poly') return
  ctx.beginPath()
  for (const r of g.rings) {
    for (let i = 0; i < r.length; i += 2) {
      const x = f.ox + r[i] * f.s, y = f.oy + r[i + 1] * f.s
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    ctx.closePath()
  }
}

/** Font and baseline origin for a text shape, in layout units. */
export function textShapePlacement(g: Extract<Geom, { kind: 'text' }>, f: Fit) {
  const c = mctx()
  c.font = g.font
  const left = c.measureText(g.text).actualBoundingBoxLeft
  return { font: g.font.replace('1000px', `${1000 * f.s}px`), x: f.ox + left * f.s, y: f.oy + g.ascent * f.s }
}

function rasterise(g: Geom, f: Fit, cols: number, rows: number): Uint8Array {
  const c = document.createElement('canvas')
  c.width = cols; c.height = rows
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.scale(1 / CELL, 1 / CELL)
  ctx.fillStyle = '#000'
  if (g.kind === 'poly') { traceShape(ctx, g, f); ctx.fill('evenodd') } else {
    const t = textShapePlacement(g, f)
    ctx.font = t.font
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(g.text, t.x, t.y)
  }
  const data = ctx.getImageData(0, 0, cols, rows).data
  const inside = new Uint8Array(cols * rows)
  for (let i = 0; i < inside.length; i++) inside[i] = data[i * 4 + 3] > 140 ? 1 : 0
  return inside
}

// ---------- word measurement ----------

const widths = new Map<string, { w: number; asc: number; desc: number }>()
/** Width, ascent and descent of a word at 100 px (they scale linearly). */
function measure100(word: string, font: string, weight: number) {
  const key = `${weight}|${font}|${word}`
  let m = widths.get(key)
  if (!m) {
    const c = mctx()
    c.font = `${weight} 100px ${font}`
    const t = c.measureText(word)
    m = { w: t.width, asc: t.actualBoundingBoxAscent, desc: t.actualBoundingBoxDescent }
    if (widths.size > 20000) widths.clear()
    widths.set(key, m)
  }
  return m
}

// ---------- words from text ----------

const STOP = new Set(`a an and are as at be but by for from had has have he her his i if in is it its me my of on or our she so that the their them then there they this to was we were what when where which who will with you your us been not no all just very
de het een en van in op te dat die is was zijn met voor aan als bij of om ook maar dan nog wel niet naar uit over door er hij zij ze we wij jij je ik mijn ons onze haar hem hun wat wie waar toen zo al heel tot na mij me u uw hebben heeft had werd wordt worden kan zal`.split(/\s+/))

export interface Word { text: string; weight: number; key: boolean }

/** Distinct words of a text with their counts, stop words left out; `keys` come first and heaviest. */
export function cloudWords(text: string, keys: string[], upper: boolean): Word[] {
  const counts = new Map<string, { text: string; n: number }>()
  for (const raw of text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []) {
    const k = raw.toLowerCase()
    if (STOP.has(k) || (raw.length < 3 && !/\d/.test(raw))) continue
    const e = counts.get(k)
    if (e) e.n++; else counts.set(k, { text: raw, n: 1 })
  }
  const keySet = new Map(keys.map((k) => [k.toLowerCase(), k]))
  for (const [k, v] of keySet) if (!counts.has(k)) counts.set(k, { text: v, n: 1 })
  const max = Math.max(1, ...[...counts.values()].map((v) => v.n))
  return [...counts.entries()]
    .map(([k, v]) => ({ text: upper ? v.text.toUpperCase() : v.text, weight: keySet.has(k) ? max * 1.6 : v.n, key: keySet.has(k) }))
    .sort((a, b) => b.weight - a.weight || a.text.localeCompare(b.text))
}

// ---------- placement ----------

/** One word on the poster: baseline origin, size and rotation in layout units; `tone` picks a colour. */
export interface Placed { text: string; x: number; y: number; size: number; vertical: boolean; tone: 0 | 1 | 2 | 3 }

export interface LayoutInput {
  geom: Geom; boxH: number
  mode: 'cloud' | 'story'
  text: string; keys: string[]
  font: string; weight: number; upper: boolean
  /** 0.5…2: word size */
  scale: number
  vertical: boolean
  /** story: repeat the text until the shape is full (otherwise the size fits it once) */
  repeat: boolean
  seed: string
}

export interface WordLayout { fit: Fit; words: Placed[] }

export function layoutWords(o: LayoutInput): WordLayout {
  const fit = fitShape(o.geom, 1000, o.boxH)
  const cols = Math.ceil(1000 / CELL), rows = Math.ceil(o.boxH / CELL)
  const inside = rasterise(o.geom, fit, cols, rows)
  return { fit, words: o.mode === 'cloud' ? cloud(o, inside, cols, rows) : story(o, inside, cols, rows) }
}

function cloud(o: LayoutInput, inside: Uint8Array, cols: number, rows: number): Placed[] {
  const words = cloudWords(o.text, o.keys, o.upper)
  if (!words.length) return []
  const rand = rng(hash128(`${o.seed}|cloud`))
  const free = inside.slice()
  const cells: number[] = []
  let cx = 0, cy = 0
  for (let i = 0; i < free.length; i++) if (free[i]) { cells.push(i); cx += i % cols; cy += (i / cols) | 0 }
  if (!cells.length) return []
  cx /= cells.length; cy /= cells.length
  const area = cells.length * CELL * CELL
  const maxW = words[0].weight
  // the biggest word takes about a third of the shape's width
  const shapeW = Math.sqrt(area)
  const big = (shapeW * 0.15 * o.scale) / Math.max(0.6, Math.sqrt(measure100(words[0].text, o.font, o.weight).w / 400))
  const small = Math.max(7, big * 0.07)
  const out: Placed[] = []

  const fits = (c0: number, r0: number, cw: number, ch: number) => {
    if (c0 < 0 || r0 < 0 || c0 + cw > cols || r0 + ch > rows) return false
    for (let r = r0; r < r0 + ch; r++) {
      const row = r * cols
      for (let c = c0; c < c0 + cw; c++) if (!free[row + c]) return false
    }
    return true
  }
  const take = (c0: number, r0: number, cw: number, ch: number) => {
    for (let r = r0; r < r0 + ch; r++) free.fill(0, r * cols + c0, r * cols + c0 + cw)
  }

  const place = (w: Word, size: number, central: boolean): boolean => {
    const m = measure100(w.text, o.font, o.weight)
    const k = size / 100
    const vertical = o.vertical && rand() < 0.28
    const len = m.w * k, thick = (m.asc + m.desc) * k
    const pad = Math.max(1, size * 0.08)
    const bw = Math.ceil(((vertical ? thick : len) + pad) / CELL), bh = Math.ceil(((vertical ? len : thick) + pad) / CELL)
    let best = -1, bestD = Infinity
    const tries = central ? 900 : 260
    for (let t = 0; t < tries; t++) {
      const cell = cells[(rand() * cells.length) | 0]
      const c0 = (cell % cols) - (bw >> 1), r0 = ((cell / cols) | 0) - (bh >> 1)
      if (!fits(c0, r0, bw, bh)) continue
      if (!central) { best = r0 * cols + c0; break }
      const d = (c0 + bw / 2 - cx) ** 2 + (r0 + bh / 2 - cy) ** 2
      if (d < bestD) { bestD = d; best = r0 * cols + c0 }
    }
    if (best < 0) return false
    const c0 = best % cols, r0 = (best / cols) | 0
    take(c0, r0, bw, bh)
    const x = c0 * CELL + pad / 2, y = r0 * CELL + pad / 2
    const tone = (w.key ? 1 : [0, 0, 0, 2, 3][(rand() * 5) | 0]) as Placed['tone']
    // vertical words read bottom to top: rotate −90° around the baseline origin
    out.push(vertical
      ? { text: w.text, x: x + m.asc * k, y: y + len, size, vertical, tone }
      : { text: w.text, x, y: y + m.asc * k, size, vertical, tone })
    return true
  }

  // first pass: every word once, sized by weight, as close to the middle as fits
  words.forEach((w, i) => {
    let size = small + (big - small) * Math.sqrt(w.weight / maxW)
    for (let shrink = 0; shrink < 6 && !place(w, size, i < 12); shrink++) size *= 0.82
  })
  // then fill what is left with ever smaller repeats
  let size = Math.min(big * 0.42, small * 6)
  let misses = 0
  for (let n = 0; n < 4000 && size >= small; n++) {
    const w = words[(rand() * Math.min(words.length, 40)) | 0]
    if (place({ ...w, key: false }, size * (0.85 + rand() * 0.3), false)) misses = 0
    else if (++misses > 50) { size *= 0.8; misses = 0 }
  }
  return out
}

function story(o: LayoutInput, inside: Uint8Array, cols: number, rows: number): Placed[] {
  const tokens = (o.upper ? o.text.toUpperCase() : o.text).split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  const keys = new Set(o.keys.map((k) => k.toLowerCase()))
  const bare = (t: string) => t.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')

  // horizontal runs where a whole line band is inside the shape
  const spans = (top: number, bottom: number) => {
    const r0 = Math.max(0, Math.floor(top / CELL)), r1 = Math.min(rows - 1, Math.ceil(bottom / CELL))
    const out: [number, number][] = []
    let start = -1
    for (let c = 0; c <= cols; c++) {
      let ok = c < cols
      for (let r = r0; ok && r <= r1; r++) ok = inside[r * cols + c] === 1
      if (ok && start < 0) start = c
      if (!ok && start >= 0) { out.push([start * CELL, c * CELL]); start = -1 }
    }
    return out
  }

  /** Flow at one size; returns the words and whether the whole text got placed. */
  const flow = (size: number, repeat: boolean) => {
    const k = size / 100
    const space = measure100(' ', o.font, o.weight).w * k * 1.1
    const sep = '·'
    const lineH = size * 1.22
    const out: Placed[] = []
    let i = 0, laps = 0
    const next = (): string | null => {
      if (i >= tokens.length) {
        if (!repeat) return null
        i = 0; laps++
        return sep
      }
      return tokens[i++]
    }
    let pending: string | null = next()
    const width = (w: string) => measure100(w, o.font, o.weight).w * k
    for (let y = size * 0.9; y < o.boxH && pending !== null; y += lineH) {
      for (const [x0, x1] of spans(y - size * 0.78, y + size * 0.24)) {
        if (pending === null || x1 - x0 < size * 2.5) continue
        const line: string[] = []
        let used = 0
        while (pending !== null) {
          const w = width(pending)
          const add = (line.length ? space : 0) + w
          if (used + add > x1 - x0) break
          line.push(pending); used += add
          pending = next()
        }
        if (!line.length) continue
        // justify full lines; the very last line of a single pass stays ragged
        const gaps = line.length - 1
        const extra = gaps && (pending !== null || repeat) ? Math.min((x1 - x0 - used) / gaps, size * 1.6) : 0
        let x = x0 + (gaps ? 0 : (x1 - x0 - used) / 2)
        for (const w of line) {
          out.push({ text: w, x, y, size, vertical: false, tone: w === sep ? 2 : keys.has(bare(w)) ? 1 : 0 })
          x += width(w) + space + extra
        }
      }
    }
    return { out, done: pending === null && laps === 0 }
  }

  if (o.repeat) return flow(16 * o.scale, true).out
  // largest size at which the story still fits once
  let lo = 4, hi = 140
  for (let it = 0; it < 14; it++) {
    const mid = (lo + hi) / 2
    if (flow(mid, false).done) lo = mid; else hi = mid
  }
  return flow(lo, false).out
}
