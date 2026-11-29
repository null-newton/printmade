import { drawWatermark, fitFont, rgba, spacedText } from '../star-map/render'
import { begin, fontOf, wrap, type ArtPalette } from '../personal/art'
import { drawPlayer } from '../sound-wave/render'
import { heartPath } from '../heartbeat/render'

export type Cover = 'ink' | 'accent' | 'none'
export type Like = 'none' | 'outline' | 'filled'

export interface SongOptions {
  song: string; artist: string; lyrics: string; dedication: string
  /** song length in seconds and how much of it has played (0–1) */
  length: number; progress: number
  cover: Cover; align: 'left' | 'center'; like: Like
  /** bar heights 0–1 for the little wave above the player, or null for none */
  bars: number[] | null
  palette: ArtPalette; font: string; frame: boolean
}

/** The largest size at which `text` wraps into the box, and its lines. */
function fitParagraph(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, maxW: number, maxH: number, lineH: number) {
  let lo = 4, hi = Math.max(8, maxH)
  let best: { size: number; lines: string[] } = { size: lo, lines: [] }
  for (let i = 0; i < 22; i++) {
    const size = (lo + hi) / 2
    ctx.font = `${weight} ${size}px ${family}`
    const lines = wrap(ctx, text, maxW)
    const wide = lines.some((l) => ctx.measureText(l).width > maxW)
    if (!wide && lines.length * size * lineH <= maxH) { best = { size, lines }; lo = size } else hi = size
  }
  return best
}

/** A song shown as a music player: the lyrics on the cover, title and artist, a wave and the controls. */
export function renderSong(canvas: HTMLCanvasElement, width: number, height: number, o: SongOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const W = canvas.width, H = canvas.height
  const font = fontOf(o.font)
  const m = Math.min(W, H) * 0.085
  const w = W - 2 * m
  const unit = w / 1000

  // from the bottom up: dedication, controls, wave, title row
  const dedH = o.dedication.trim() ? H * 0.04 : 0
  const playerH = Math.min(H * 0.12, w * 0.17)
  const waveH = o.bars ? Math.min(H * 0.06, w * 0.085) : 0
  const titleH = Math.min(H * 0.1, w * 0.14)
  const playerY = H - m - dedH - playerH
  const waveY = playerY - waveH - (o.bars ? playerH * 0.12 : 0)
  const titleY = waveY - titleH
  const coverH = Math.min(w * 1.02, titleY - m - H * 0.025)
  const coverY = m + Math.max(0, (titleY - m - H * 0.025 - coverH) / 2)

  if (o.frame) {
    ctx.strokeStyle = rgba(pal.text, 0.75)
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0016)
    const inset = m * 0.42
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
  }

  // ---- the cover with the lyrics
  const boxed = o.cover !== 'none'
  if (boxed) {
    ctx.fillStyle = o.cover === 'ink' ? pal.ink : pal.accent
    ctx.beginPath(); ctx.roundRect(m, coverY, w, coverH, w * 0.018); ctx.fill()
  }
  const pad = boxed ? w * 0.085 : w * 0.02
  const text = o.lyrics.trim() || o.song
  if (text) {
    const lineH = 1.2
    const shown = font.upper ? text.toUpperCase() : text
    const fit = fitParagraph(ctx, shown, font.title, font.titleWeight, w - 2 * pad, coverH - 2 * pad, lineH)
    // keep the lines as typed when that costs little size: wrapping mid-line reads badly
    const own = shown.split('\n')
    ctx.font = `${font.titleWeight} 100px ${font.title}`
    const whole = Math.min((w - 2 * pad) * 100 / Math.max(1, ...own.map((l) => ctx.measureText(l).width)), (coverH - 2 * pad) / (own.length * lineH))
    if (whole >= fit.size * 0.62) { fit.size = whole; fit.lines = own }
    const size = Math.min(fit.size, coverH * 0.16)
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.fillStyle = boxed ? pal.bg : pal.ink
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = o.align
    const blockH = fit.lines.length * size * lineH
    let y = coverY + (boxed ? coverH - pad - blockH : (coverH - blockH) / 2) + size * 0.95
    const x = o.align === 'left' ? m + pad : m + w / 2
    for (const line of fit.lines) { ctx.fillText(line, x, y); y += size * lineH }
  }

  // ---- title, artist and the heart
  const likeS = titleH * 0.36
  const textW = w - (o.like !== 'none' ? likeS * 2.2 : 0)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  if (o.song.trim()) {
    const size = fitFont(ctx, o.song, font.title, font.titleWeight, titleH * 0.42, textW)
    ctx.font = `${font.titleWeight} ${size}px ${font.title}`
    ctx.fillStyle = pal.text
    ctx.fillText(o.song, m, titleY + titleH * 0.48)
  }
  if (o.artist.trim()) {
    const size = fitFont(ctx, o.artist, font.body, 400, titleH * 0.22, textW)
    ctx.font = `400 ${size}px ${font.body}`
    ctx.fillStyle = rgba(pal.text, 0.68)
    ctx.fillText(o.artist, m, titleY + titleH * 0.82)
  }
  if (o.like !== 'none') {
    heartPath(ctx, m + w - likeS * 0.65, titleY + titleH * 0.5, likeS)
    if (o.like === 'filled') { ctx.fillStyle = pal.accent; ctx.fill() }
    else { ctx.strokeStyle = pal.text; ctx.lineWidth = Math.max(1, likeS * 0.075); ctx.lineJoin = 'round'; ctx.stroke() }
  }

  // ---- the wave, played part in ink
  if (o.bars) {
    const n = o.bars.length
    const step = w / n, bw = Math.max(1, step * 0.58)
    o.bars.forEach((v, i) => {
      const h = Math.max(bw, v * waveH)
      ctx.fillStyle = (i + 0.5) / n <= o.progress ? pal.ink : pal.soft
      ctx.beginPath(); ctx.roundRect(m + i * step + (step - bw) / 2, waveY + waveH - h, bw, h, bw / 2); ctx.fill()
    })
  }

  drawPlayer(ctx, { x: m, y: playerY + playerH * 0.08, w, h: playerH * 0.92 }, { palette: pal, font: o.font, progress: o.progress, length: o.length }, unit)

  if (dedH) {
    const txt = o.dedication.toUpperCase()
    const size = fitFont(ctx, txt, font.body, 400, dedH * 0.42, w, 0.18)
    ctx.font = `400 ${size}px ${font.body}`
    ctx.fillStyle = rgba(pal.text, 0.75)
    spacedText(ctx, txt, W / 2, H - m - dedH * 0.2, size * 0.18)
  }
  if (watermark) drawWatermark(ctx, W, H, watermark, font.body)
}
