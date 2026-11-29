/**
 * A realistic Moon, drawn per pixel: an albedo map of the near side (seas,
 * highlands, craters and the bright ray systems at their selenographic places)
 * on a sphere lit by the Sun at the right phase angle. The seas foreshorten
 * towards the limb and the terminator falls off softly, as on a photograph.
 *
 * The albedo map is built once (equirectangular, near side only) and cached.
 */

const RAD = Math.PI / 180
const TW = 1024, TH = 512 // texture: longitude −90…90 → 0…TW, latitude 90…−90 → 0…TH

// ---------- seeded value noise ----------

function hash(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x: number, y: number, s: number, oct = 5) {
  let sum = 0, amp = 0.5, f = 1
  for (let i = 0; i < oct; i++) { sum += amp * noise(x * f, y * f, s + i); amp *= 0.5; f *= 2.03 }
  return sum
}

// ---------- the near side ----------

/** Seas: latitude, longitude (east positive, toward Crisium), radius in degrees, darkness 0–1. */
const MARIA: [number, number, number, number][] = [
  [33, -16, 15, 1], [38, -24, 9, 1], [27, -8, 9, 0.95], // Imbrium
  [45, -31, 5, 0.9], // Sinus Iridum
  [28, 17.5, 9.5, 0.85], // Serenitatis
  [8.5, 31, 10, 1], [14, 26, 6, 1], [2, 25, 6, 0.95], // Tranquillitatis
  [17, 59, 7.5, 1], // Crisium
  [-7.8, 51, 8.5, 0.85], [-2, 55, 5, 0.85], // Fecunditatis
  [-15, 35, 5, 0.85], // Nectaris
  [-21, -16.6, 9, 0.8], [-14, -12, 5, 0.75], // Nubium
  [-10, -23, 6, 0.8], // Cognitum
  [7, -31, 7, 0.8], // Insularum
  [13, 4, 4, 0.8], [2, 1, 3, 0.7], // Vaporum, Sinus Medii
  [-24, -39, 5, 0.9], // Humorum
  [22, -52, 12, 0.9], [8, -55, 12, 0.9], [-4, -45, 10, 0.85], [32, -45, 8, 0.85], [-12, -52, 7, 0.8], [42, -50, 6, 0.8], // Procellarum
  [56, -30, 5, 0.75], [57, -15, 5, 0.75], [57, 0, 5, 0.75], [56, 15, 4.5, 0.7], [55, 28, 4, 0.7], [54, -42, 4, 0.7], // Frigoris
  [-39, 61, 4, 0.6], [-31, 70, 4, 0.5], [3, 86, 4, 0.6], [-5, 80, 3, 0.5], // Australe, Smythii, Marginis edges
  [20, 2, 3, 0.55], [32, 5, 3, 0.55], // Sinus Aestuum, Lacus Mortis-ish
]
/** Young bright craters with rays: latitude, longitude, crater radius (°), ray length (°), strength. */
const RAYED: [number, number, number, number, number][] = [
  [-43.3, -11.2, 1.4, 45, 1], // Tycho
  [9.6, -20.1, 1.4, 14, 0.75], // Copernicus
  [8.1, -38, 0.6, 9, 0.6], // Kepler
  [23.7, -47.4, 0.6, 6, 0.8], // Aristarchus
  [-8.9, 61.1, 0.7, 8, 0.5], // Langrenus
  [-3.2, 39.9, 0.4, 6, 0.4], // Censorinus-ish
  [27.7, 39.5, 0.5, 5, 0.35],
]

let cached: Float32Array | null = null

/** Albedo 0–1 over the near side, equirectangular TW × TH. */
function albedoMap(): Float32Array {
  if (cached) return cached
  const map = new Float32Array(TW * TH)
  // random craters, more small than big
  type Crater = [number, number, number] // lat, lon, radius (°)
  const craters: Crater[] = []
  for (let i = 0; i < 1500; i++) {
    const r = 0.3 + 3.2 * Math.pow(hash(i, 1, 77), 4)
    craters.push([Math.asin(hash(i, 2, 77) * 2 - 1) / RAD, hash(i, 3, 77) * 180 - 90, r])
  }
  // grid of craters for quick lookup
  const G = 10, cells: Crater[][] = Array.from({ length: (180 / G + 1) * (180 / G + 1) }, () => [])
  const cellOf = (lat: number, lon: number) => Math.floor((lat + 90) / G) * (180 / G + 1) + Math.floor((lon + 90) / G)
  for (const c of craters) {
    const span = Math.ceil((c[2] * 1.6) / G)
    for (let a = -span; a <= span; a++) for (let b = -span; b <= span; b++) {
      const la = c[0] + a * G, lo = c[1] + b * G
      if (la < -90 || la > 90 || lo < -90 || lo > 90) continue
      cells[cellOf(la, lo)].push(c)
    }
  }
  for (let j = 0; j < TH; j++) {
    const lat = 90 - ((j + 0.5) / TH) * 180
    const cl = Math.cos(lat * RAD)
    for (let i = 0; i < TW; i++) {
      const lon = ((i + 0.5) / TW) * 180 - 90
      // highlands: bright, mottled
      let v = 0.74 + (fbm(lon / 14, lat / 14, 3) - 0.5) * 0.28 + (fbm(lon / 2.2, lat / 2.2, 9, 3) - 0.5) * 0.1
      // seas with ragged, noisy shores and some inner variation
      let sea = 0
      const wob = (fbm(lon / 6, lat / 6, 21) - 0.5) * 0.9 + (fbm(lon / 1.8, lat / 1.8, 41, 3) - 0.5) * 0.35
      for (const [mla, mlo, mr, md] of MARIA) {
        const dl = (lon - mlo) * cl, dd = lat - mla
        const d = Math.sqrt(dl * dl + dd * dd) / mr + wob
        if (d < 1.25) sea = Math.max(sea, md * Math.min(1, Math.max(0, (1.25 - d) / 0.35)))
      }
      if (sea > 0) {
        const tone = 0.44 + (fbm(lon / 5, lat / 5, 31, 4) - 0.5) * 0.2
        v = v * (1 - sea) + tone * sea
      }
      // craters: dark floors, bright rims, fewer of them in the seas
      const cell = cells[cellOf(lat, lon)]
      for (const [cla, clo, cr] of cell) {
        const dl = (lon - clo) * cl, dd = lat - cla
        const d = Math.sqrt(dl * dl + dd * dd) / cr
        if (d > 1.5) continue
        const k = sea > 0.5 && cr < 2.5 ? 0.35 : 1
        if (d < 0.85) v -= 0.035 * k * (1 - d / 0.85)
        else if (d < 1.15) v += 0.035 * k * (1 - Math.abs(d - 1) / 0.15)
        else v += 0.012 * k * (1.5 - d) / 0.35
      }
      // ray systems
      for (const [rla, rlo, rr, rl, rs] of RAYED) {
        const dl = (lon - rlo) * cl, dd = lat - rla
        const dist = Math.sqrt(dl * dl + dd * dd)
        if (dist > rl) continue
        if (dist < rr * 1.6) { v += rs * 0.35 * (1 - dist / (rr * 1.6)); continue }
        const ang = Math.atan2(dd, dl)
        const rays = Math.pow(Math.max(0, Math.sin(ang * 11 + rla) * Math.sin(ang * 7 - rlo) + 0.2), 3)
        const fall = Math.pow(1 - dist / rl, 1.6)
        v += rs * (0.18 * fall + 0.25 * rays * fall) * (0.6 + 0.4 * noise(dist * 2, ang * 6, 5))
      }
      map[j * TW + i] = Math.max(0.05, Math.min(1, v))
    }
  }
  cached = map
  return map
}

function sample(map: Float32Array, lat: number, lon: number) {
  const x = Math.min(TW - 1.001, Math.max(0, ((lon + 90) / 180) * TW - 0.5))
  const y = Math.min(TH - 1.001, Math.max(0, ((90 - lat) / 180) * TH - 0.5))
  const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi
  const a = map[yi * TW + xi], b = map[yi * TW + xi + 1], c = map[(yi + 1) * TW + xi], d = map[(yi + 1) * TW + xi + 1]
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

export const hexRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const lum = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

/**
 * Draw the realistic Moon. `k` lit fraction, `limb` screen direction of the bright
 * limb (canvas radians), `face` rotation of lunar north from screen up (radians).
 * Tones run from `shadow` (unlit) to `lit` (the brightest highlands).
 */
export function drawRealMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number, limb: number, face: number, shadow: string, lit: string, earthshine = 0.07) {
  const map = albedoMap()
  const lo = hexRgb(shadow), hi = hexRgb(lit)
  const N = Math.max(8, Math.min(2600, Math.ceil(r * 2)))
  const off = document.createElement('canvas')
  off.width = off.height = N
  const octx = off.getContext('2d')!
  const img = octx.createImageData(N, N)
  const data = img.data
  // Sun direction in screen space (x right, y down, z toward the viewer)
  const cosI = 2 * k - 1, sinI = Math.sqrt(Math.max(0, 1 - cosI * cosI))
  const sx = Math.cos(limb) * sinI, sy = Math.sin(limb) * sinI, sz = cosI
  const cf = Math.cos(-face), sf = Math.sin(-face)
  const R = N / 2
  for (let j = 0; j < N; j++) {
    const v = (j + 0.5 - R) / R
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5 - R) / R
      const d2 = u * u + v * v
      const p = (j * N + i) * 4
      const edge = Math.min(1, Math.max(0, (1 - Math.sqrt(d2)) * R + 0.5))
      if (edge <= 0) { data[p + 3] = 0; continue }
      const z = Math.sqrt(Math.max(0, 1 - d2))
      // into the Moon's own frame (lunar north up, east to the right)
      const mx = u * cf - v * sf, my = u * sf + v * cf
      const lat = Math.asin(Math.max(-1, Math.min(1, -my))) / RAD
      const lon = Math.atan2(mx, z) / RAD
      const a = sample(map, lat, lon)
      // Lommel–Seeliger with a little Lambert: flat at full moon, soft terminator, darker limb at crescent
      const mu0 = u * sx + v * sy + z * sz
      let light = 0
      if (mu0 > 0) {
        const ls = mu0 / (mu0 + Math.max(0.02, z))
        // a little gamma keeps the terminator crisp, as the Moon's relief makes it look
        light = Math.pow(1.28 * ls + 0.25 * mu0, 0.7)
      }
      const s = Math.min(1, a * Math.min(1.15, light) * 1.12 + a * earthshine)
      data[p] = lo[0] + (hi[0] - lo[0]) * s
      data[p + 1] = lo[1] + (hi[1] - lo[1]) * s
      data[p + 2] = lo[2] + (hi[2] - lo[2]) * s
      data[p + 3] = 255 * edge
    }
  }
  octx.putImageData(img, 0, 0)
  ctx.drawImage(off, x - r, y - r, r * 2, r * 2)
}
