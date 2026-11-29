import { contours } from '../map/geo'
import { hash128, rng } from '../personal/art'

/**
 * Fingerprints as fields on a grid: a grown one is a smooth "ridge count" field whose
 * level lines are the ridges (a whorl, loop or arch around a core, warped by noise);
 * a scanned one is the photo with its ridges brought out. Both are traced with
 * marching squares into vector lines.
 */

export type Pattern = 'whorl' | 'loop' | 'arch'

/** A field on a grid of w × h, with coordinates u ∈ [−0.8, 0.8], v ∈ [−1, 1] (v down). */
export interface Field { w: number; h: number; values: Float32Array; kind: 'count' | 'ridge' }

export const GRID_W = 280, GRID_H = 350

function noise2(seed: [number, number, number, number]) {
  const r = rng(seed)
  const N = 64
  const tab = Float32Array.from({ length: N * N }, () => r() * 2 - 1)
  const at = (i: number, j: number) => tab[((j % N + N) % N) * N + ((i % N + N) % N)]
  const fade = (t: number) => t * t * (3 - 2 * t)
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), fx = fade(x - i), fy = fade(y - j)
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
}

/** The ridge-count field of a fingerprint grown from `seed`. */
export function growField(seed: string, pattern: Pattern): Field {
  const h = hash128(`fingerprint ${seed}`)
  const r = rng(h)
  const n1 = noise2([h[1], h[2], h[3], h[0]]), n2 = noise2([h[2], h[3], h[0], h[1]]), n3 = noise2([h[3], h[0], h[1], h[2]])
  const tilt = (r() - 0.5) * 0.5 + (pattern === 'loop' ? (r() < 0.5 ? -0.35 : 0.35) : 0)
  const coreU = (r() - 0.5) * 0.14, coreV = -0.12 + (r() - 0.5) * 0.12
  const loopLen = 0.22 + r() * 0.16
  const squash = 0.86 + r() * 0.12
  const ct = Math.cos(tilt), st = Math.sin(tilt)
  const values = new Float32Array(GRID_W * GRID_H)
  for (let j = 0; j < GRID_H; j++) {
    for (let i = 0; i < GRID_W; i++) {
      let u = -0.8 + (1.6 * i) / (GRID_W - 1), v = -1 + (2 * j) / (GRID_H - 1)
      // a gentle warp, so no line is quite regular
      u += 0.045 * n1(u * 2.2 + 7, v * 2.2)
      v += 0.045 * n2(u * 2.2, v * 2.2 + 3)
      const x = (u - coreU) * ct - (v - coreV) * st, y = (u - coreU) * st + (v - coreV) * ct
      let core: number
      if (pattern === 'whorl') {
        core = Math.hypot(x / squash, y)
      } else {
        // distance to a short stem hanging down from the core: nested U shapes
        const sy = Math.max(0, Math.min(loopLen, y))
        core = Math.hypot(x, y - sy)
      }
      // outside the core the ridges become wide flat arches over the finger, growing
      // outwards in the same direction as the core's, so the two blend without knots
      const outer = Math.hypot(x * 0.72, y)
      const wCore = Math.exp(-((Math.hypot(x, y * 0.85) / 0.5) ** 4))
      const arch = y * 0.92 - 0.42 * Math.exp(-(x * x) / 0.3) + 0.6
      const f = pattern === 'arch' ? arch + 0.12 * Math.exp(-((x * x + (y + 0.1) ** 2) / 0.05)) : wCore * core + (1 - wCore) * outer
      values[j * GRID_W + i] = f + 0.006 * n3(u * 9, v * 9)
    }
  }
  return { w: GRID_W, h: GRID_H, values, kind: 'count' }
}

/** A scan stored small: w × h bytes, base64 (128 = the ridge edge). */
export interface Scan { w: number; h: number; data: string }

/** Bring out the ridges of a photo or scan of a fingerprint: dark ridges become high values. */
export async function readScan(file: File): Promise<Scan> {
  const bmp = await createImageBitmap(file)
  const s = Math.min(1, Math.max(GRID_W / bmp.width, GRID_H / bmp.height) * 1.0)
  const w = Math.max(40, Math.round(bmp.width * s)), h = Math.max(40, Math.round(bmp.height * s))
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.drawImage(bmp, 0, 0, w, h)
  const px = ctx.getImageData(0, 0, w, h).data
  const g = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) g[i] = 255 - (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2])
  // local contrast: subtract the blurred image and divide by the local spread, so uneven
  // light and ink pressure don't swallow ridges
  const rad = Math.max(3, Math.round(Math.min(w, h) / 30))
  const mean = boxBlur(g, w, h, rad)
  const dev = boxBlur(g.map((v, i) => (v - mean[i]) ** 2), w, h, rad)
  const sharp = boxBlur(g.map((v, i) => (v - mean[i]) / Math.sqrt(dev[i] + 40)), w, h, 1)
  const out = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) out[i] = Math.max(0, Math.min(255, Math.round(128 + sharp[i] * 60)))
  let bin = ''
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i])
  return { w, h, data: btoa(bin) }
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    let s = 0, n = 0
    for (let x = -r; x < w + r; x++) {
      if (x + r < w) { s += src[y * w + x + r]; n++ }
      if (x - r - 1 >= 0) { s -= src[y * w + x - r - 1]; n-- }
      if (x >= 0 && x < w) tmp[y * w + x] = s / n
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0, n = 0
    for (let y = -r; y < h + r; y++) {
      if (y + r < h) { s += tmp[(y + r) * w + x]; n++ }
      if (y - r - 1 >= 0) { s -= tmp[(y - r - 1) * w + x]; n-- }
      if (y >= 0 && y < h) out[y * w + x] = s / n
    }
  }
  return out
}

export function scanField(scan: Scan): Field {
  const bin = atob(scan.data)
  const values = new Float32Array(scan.w * scan.h)
  for (let i = 0; i < values.length; i++) values[i] = (bin.charCodeAt(i) - 128) / 128
  // a valley border, so every ridge outline closes
  for (let x = 0; x < scan.w; x++) { values[x] = -1; values[(scan.h - 1) * scan.w + x] = -1 }
  for (let y = 0; y < scan.h; y++) { values[y * scan.w] = -1; values[y * scan.w + scan.w - 1] = -1 }
  return { w: scan.w, h: scan.h, values, kind: 'ridge' }
}

/**
 * Trace a field into polylines (grid coordinates). A count field gives one line per
 * ridge every `spacing`; a ridge field (or a count field turned into bands for
 * `filled`) gives the ridge outlines at `level`.
 */
export function trace(f: Field, o: { spacing: number; filled: boolean; level: number }): number[][] {
  let grid = f.values, interval: number, floor = -Infinity
  if (f.kind === 'count' && o.filled) {
    // ridges as bands: cos of the ridge count, cut at `level`
    grid = f.values.map((v) => Math.cos((2 * Math.PI * v) / o.spacing) - o.level)
    interval = 1000; floor = -1
  } else if (f.kind === 'count') {
    interval = o.spacing
  } else {
    grid = f.values.map((v) => v - o.level)
    interval = 1000; floor = -1
  }
  if (interval === 1000) {
    // a single level at 0: shift so the only multiple of the interval inside the range is 0
    grid = grid.map((v) => (v === 0 ? 1e-6 : v))
    // a valley all round, so every ridge outline closes and fills cleanly
    for (let x = 0; x < f.w; x++) { grid[x] = -2; grid[(f.h - 1) * f.w + x] = -2 }
    for (let y = 0; y < f.h; y++) { grid[y * f.w] = -2; grid[y * f.w + f.w - 1] = -2 }
  }
  const segs: number[] = []
  contours(grid, f.w, f.h, interval, floor, (_l, x0, y0, x1, y1) => { segs.push(x0, y0, x1, y1) })
  return chain(segs)
}

/** Join segments that share end points into polylines. */
function chain(segs: number[]): number[][] {
  const key = (x: number, y: number) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`
  const ends = new Map<string, number[]>()
  const n = segs.length / 4
  for (let s = 0; s < n; s++) {
    for (const e of [0, 1]) {
      const k = key(segs[s * 4 + e * 2], segs[s * 4 + e * 2 + 1])
      const list = ends.get(k)
      if (list) list.push(s * 2 + e); else ends.set(k, [s * 2 + e])
    }
  }
  const used = new Uint8Array(n)
  const lines: number[][] = []
  const other = (s: number, e: number) => [segs[s * 4 + (1 - e) * 2], segs[s * 4 + (1 - e) * 2 + 1]]
  const walk = (x: number, y: number, out: number[]) => {
    for (;;) {
      const next = ends.get(key(x, y))?.find((id) => !used[id >> 1])
      if (next === undefined) return
      const s = next >> 1, e = next & 1
      used[s] = 1
      ;[x, y] = other(s, e)
      out.push(x, y)
    }
  }
  for (let s = 0; s < n; s++) {
    if (used[s]) continue
    used[s] = 1
    const fwd = [segs[s * 4], segs[s * 4 + 1], segs[s * 4 + 2], segs[s * 4 + 3]]
    walk(fwd[2], fwd[3], fwd)
    const back: number[] = []
    walk(fwd[0], fwd[1], back)
    const line: number[] = []
    for (let i = back.length - 2; i >= 0; i -= 2) line.push(back[i], back[i + 1])
    lines.push(line.concat(fwd))
  }
  return lines
}

/** Small gaps along the ridges, as in a real print (seeded): breaks lines into pieces, dropping a few. */
export function breakRidges(lines: number[][], seed: string, amount: number): number[][] {
  if (amount <= 0) return lines
  const r = rng(hash128(`ridge breaks ${seed}`))
  const out: number[][] = []
  for (const l of lines) {
    let cur: number[] = []
    for (let i = 0; i < l.length; i += 2) {
      if (cur.length >= 8 && r() < amount * 0.012) {
        out.push(cur)
        cur = []
        i += 2 * Math.floor(1 + r() * 3) // the gap
        continue
      }
      cur.push(l[i], l[i + 1])
    }
    if (cur.length >= 4) out.push(cur)
  }
  return out
}
