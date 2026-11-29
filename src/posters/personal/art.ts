import { FONTS, drawTextBlock, drawWatermark, rgba } from '../star-map/render'

/**
 * Shared pieces of the "personal data → art" posters (sound wave, name pattern,
 * life calendar, family tree): themes, the poster layout, text, frame and a
 * seeded random generator.
 */

export interface ArtPalette {
  bg: string
  /** main marks */
  ink: string
  /** highlights: milestones, the played part, a second pattern colour */
  accent: string
  /** a third pattern colour */
  accent2: string
  /** faint marks: future weeks, the unplayed part, tile backgrounds */
  soft: string
  text: string
}

export const ART_THEMES: Record<string, { name: { en: string; nl: string }; font: string; palette: ArtPalette }> = {
  paper: { name: { en: 'Paper', nl: 'Papier' }, font: 'cormorant',
    palette: { bg: '#f5f0e6', ink: '#1c2333', accent: '#b5523b', accent2: '#d6a24a', soft: '#ddd3c1', text: '#1c2333' } },
  minimal: { name: { en: 'Minimal', nl: 'Minimaal' }, font: 'montserrat',
    palette: { bg: '#ffffff', ink: '#1d1d1f', accent: '#d2452f', accent2: '#2f5bd2', soft: '#e4e4e4', text: '#1d1d1f' } },
  noir: { name: { en: 'Noir', nl: 'Noir' }, font: 'montserrat',
    palette: { bg: '#0d0d0d', ink: '#f2f2f2', accent: '#e8b04a', accent2: '#8a8a8a', soft: '#2e2e2e', text: '#f2f2f2' } },
  midnight: { name: { en: 'Midnight', nl: 'Middernacht' }, font: 'playfair',
    palette: { bg: '#0b1026', ink: '#d3dbff', accent: '#ffd27a', accent2: '#7d8de0', soft: '#232c58', text: '#f4f6ff' } },
  blush: { name: { en: 'Blush', nl: 'Poederroze' }, font: 'josefin',
    palette: { bg: '#f2ddd5', ink: '#3b2b30', accent: '#b33a3a', accent2: '#d98f6f', soft: '#e3c4b9', text: '#3b2b30' } },
  forest: { name: { en: 'Forest', nl: 'Woud' }, font: 'playfair',
    palette: { bg: '#11231c', ink: '#efe4c6', accent: '#e0a458', accent2: '#7fa58a', soft: '#29443a', text: '#efe4c6' } },
  bauhaus: { name: { en: 'Bauhaus', nl: 'Bauhaus' }, font: 'josefin',
    palette: { bg: '#efe8d8', ink: '#1a1a1a', accent: '#d0392b', accent2: '#2c5fa8', soft: '#e7b923', text: '#1a1a1a' } },
}

export const fontOf = (id: string) => FONTS[id] ?? FONTS.montserrat

export interface ArtLayout {
  W: number; H: number; margin: number; textH: number; unit: number
  /** area for the artwork */
  x: number; y: number; w: number; h: number; cx: number; cy: number
}

/** The artwork above, the text block below (when `poster`). */
export function artLayout(W: number, H: number, poster: boolean): ArtLayout {
  const margin = Math.min(W, H) * 0.085
  const textH = poster ? Math.min(H * 0.21, W * 0.32) : 0
  const x = margin, y = margin, w = W - 2 * margin
  const h = H - 2 * margin - textH - (poster ? margin * 0.25 : 0)
  return { W, H, margin, textH, unit: Math.min(w, h) / 1000, x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
}

/** Size the canvas, paint the paper and return the context. */
export function begin(canvas: HTMLCanvasElement, width: number, height: number, bg: string) {
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  return ctx
}

/** Frame, text block and watermark: everything drawn after the artwork. */
export function finishPoster(ctx: CanvasRenderingContext2D, L: ArtLayout, o: { frame: boolean; poster: boolean; font: string; palette: ArtPalette; title: string; subtitle: string; lines: string[] }, watermark?: string) {
  const font = fontOf(o.font)
  if (o.frame) {
    ctx.strokeStyle = rgba(o.palette.text, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(L.W, L.H) * 0.0016)
    const inset = L.margin * 0.42
    ctx.strokeRect(inset, inset, L.W - 2 * inset, L.H - 2 * inset)
  }
  if (o.poster) drawTextBlock(ctx, { W: L.W, H: L.H, margin: L.margin, textH: L.textH, unit: Math.min(L.W - 2 * L.margin, L.H) / 1000 }, font, o.palette, o.title, o.subtitle, o.lines)
  if (watermark) drawWatermark(ctx, L.W, L.H, watermark, font.body)
}

// ---------- seeded randomness ----------

/** 128-bit string hash (cyrb128): the same text always gives the same four seeds. */
export function hash128(str: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233)
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213)
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179)
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067)
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233)
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213)
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179)
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0]
}

/** Small fast PRNG (sfc32) returning floats in [0, 1). */
export function rng(seed: [number, number, number, number]) {
  let [a, b, c, d] = seed
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0
    const t = (a + b) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    d = (d + 1) | 0
    const r = (t + d) | 0
    c = (c + r) | 0
    return (r >>> 0) / 4294967296
  }
  for (let i = 0; i < 12; i++) next()
  return next
}

/** Word-wrap `text` to lines no wider than `maxW` with the current ctx.font. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxW) { out.push(line); line = word } else line = next
    }
    out.push(line)
  }
  return out
}

export const slug = (s: string, fallback: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || fallback

/**
 * A row of figures (weight · length · time, distance · hours · climb): each a small
 * spaced label over a large value, separated by fine rules, centred on `cx`.
 */
export function drawStats(ctx: CanvasRenderingContext2D, items: { label: string; value: string }[], o: {
  cx: number; y: number; maxW: number; size: number
  /** title face for the values, body face for the labels */
  valueFont: string; valueWeight: number; labelFont: string; color: string
}) {
  const shown = items.filter((s) => s.value.trim())
  if (!shown.length) return
  const colW = Math.min(o.maxW / shown.length, o.size * 7)
  const x0 = o.cx - (colW * shown.length) / 2
  const labelSize = o.size * 0.36
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  shown.forEach((s, i) => {
    const x = x0 + colW * (i + 0.5)
    let size = o.size
    ctx.font = `${o.valueWeight} ${size}px ${o.valueFont}`
    const w = ctx.measureText(s.value).width
    if (w > colW * 0.9) { size *= (colW * 0.9) / w; ctx.font = `${o.valueWeight} ${size}px ${o.valueFont}` }
    ctx.fillStyle = o.color
    ctx.fillText(s.value, x, o.y)
    ctx.font = `400 ${labelSize}px ${o.labelFont}`
    ctx.fillStyle = rgba(o.color, 0.62)
    const label = s.label.toUpperCase()
    // letter-spaced by hand so it matches the poster's detail lines
    const chars = [...label], gap = labelSize * 0.2
    const widths = chars.map((c) => ctx.measureText(c).width)
    let lx = x - (widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2
    ctx.textAlign = 'left'
    chars.forEach((c, k) => { ctx.fillText(c, lx, o.y - o.size * 1.05); lx += widths[k] + gap })
    ctx.textAlign = 'center'
    if (i) {
      ctx.strokeStyle = rgba(o.color, 0.3)
      ctx.lineWidth = Math.max(1, o.size * 0.02)
      const rx = x0 + colW * i
      ctx.beginPath(); ctx.moveTo(rx, o.y - o.size * 1.35); ctx.lineTo(rx, o.y + o.size * 0.12); ctx.stroke()
    }
  })
}
