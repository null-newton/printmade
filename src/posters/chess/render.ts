import { rgba } from '../star-map/render'
import { artLayout, begin, finishPoster, fontOf, wrap, type ArtPalette } from '../personal/art'
import type { Game } from './game'

export type Style = 'lines' | 'arcs' | 'dots'
export type BoardLook = 'checker' | 'grid' | 'none'

export interface ChessOptions {
  game: Game
  style: Style
  board: BoardLook
  coords: boolean
  /** the pieces where they stood after the last move */
  final: boolean
  /** the written moves under the board */
  moveList: boolean
  flip: boolean
  weight: number
  palette: ArtPalette; font: string; poster: boolean; frame: boolean
  title: string; subtitle: string; lines: string[]
}

const LETTER: Record<string, string> = { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: '' }

/** A chess game with every move drawn as a line (or arc) from square to square: white in ink, black in the accent. */
export function renderChess(canvas: HTMLCanvasElement, width: number, height: number, o: ChessOptions, watermark?: string) {
  const pal = o.palette
  const ctx = begin(canvas, width, height, pal.bg)
  const L = artLayout(canvas.width, canvas.height, o.poster)
  const font = fontOf(o.font)

  // the move list takes a band under the board
  let listH = 0, listLines: string[] = [], listSize = 0
  if (o.moveList && o.game.moves.length) {
    const parts: string[] = []
    o.game.moves.forEach((m, i) => parts.push(i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san))
    const text = parts.join('  ') + (o.game.result ? `  ${o.game.result}` : '')
    const maxW = Math.min(L.w, L.h * 0.8)
    for (listSize = L.unit * 22; listSize > L.unit * 9; listSize *= 0.92) {
      ctx.font = `400 ${listSize}px ${font.body}`
      listLines = wrap(ctx, text, maxW)
      if (listLines.length * listSize * 1.5 <= L.h * 0.2) break
    }
    listH = listLines.length * listSize * 1.5 + listSize * 1.5
  }

  const pad = o.coords ? L.unit * 40 : 0
  const S = Math.min(L.w - 2 * pad, L.h - listH - 2 * pad)
  const cell = S / 8
  const bx = L.cx - S / 2, by = L.y + (L.h - listH - S) / 2
  const at = (s: number): [number, number] => {
    const f = s % 8, r = Math.floor(s / 8)
    const col = o.flip ? 7 - f : f, row = o.flip ? r : 7 - r
    return [bx + (col + 0.5) * cell, by + (row + 0.5) * cell]
  }

  // ---- board
  if (o.board === 'checker') {
    ctx.fillStyle = rgba(pal.soft, 0.75)
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2 === 0) ctx.fillRect(bx + f * cell, by + r * cell, cell, cell)
  }
  if (o.board !== 'none') {
    ctx.strokeStyle = rgba(pal.text, o.board === 'grid' ? 0.28 : 0.45)
    ctx.lineWidth = Math.max(1, L.unit * (o.board === 'grid' ? 1 : 1.6))
    ctx.beginPath()
    if (o.board === 'grid') for (let i = 1; i < 8; i++) {
      ctx.moveTo(bx + i * cell, by); ctx.lineTo(bx + i * cell, by + S)
      ctx.moveTo(bx, by + i * cell); ctx.lineTo(bx + S, by + i * cell)
    }
    ctx.rect(bx, by, S, S)
    ctx.stroke()
  }
  if (o.coords) {
    ctx.fillStyle = rgba(pal.text, 0.6)
    ctx.font = `400 ${L.unit * 20}px ${font.body}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let i = 0; i < 8; i++) {
      const f = o.flip ? 7 - i : i, r = o.flip ? i : 7 - i
      ctx.fillText('abcdefgh'[f], bx + (i + 0.5) * cell, by + S + pad * 0.5)
      ctx.fillText(String(r + 1), bx - pad * 0.5, by + (i + 0.5) * cell)
    }
  }

  // ---- the moves, oldest first so the end of the game lies on top
  const lw = Math.max(1, L.unit * (1.5 + 6 * o.weight))
  const n = o.game.moves.length
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  o.game.moves.forEach((m, i) => {
    const [x0, y0] = at(m.from), [x1, y1] = at(m.to)
    const color = m.color === 'w' ? pal.ink : pal.accent
    // later moves a little stronger
    const alpha = 0.45 + 0.5 * (n > 1 ? i / (n - 1) : 1)
    if (o.style === 'dots') {
      ctx.fillStyle = rgba(color, alpha * 0.55)
      ctx.beginPath(); ctx.arc(x1, y1, cell * (0.08 + (m.capture ? 0.1 : 0.04)), 0, Math.PI * 2); ctx.fill()
      return
    }
    ctx.strokeStyle = rgba(color, alpha)
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    if (o.style === 'arcs') {
      const dx = x1 - x0, dy = y1 - y0
      const side = m.color === 'w' ? 1 : -1
      ctx.quadraticCurveTo((x0 + x1) / 2 - dy * 0.16 * side, (y0 + y1) / 2 + dx * 0.16 * side, x1, y1)
    } else ctx.lineTo(x1, y1)
    ctx.stroke()
    ctx.fillStyle = rgba(color, alpha)
    ctx.beginPath(); ctx.arc(x1, y1, lw * 1.25, 0, Math.PI * 2); ctx.fill()
  })

  // ---- the final position: white pieces open, black pieces filled, the letter inside
  if (o.final) {
    const r = cell * 0.28
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (const [s, c, k] of o.game.final) {
      const [x, y] = at(s)
      const rr = k === 'P' ? r * 0.55 : r
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2)
      ctx.fillStyle = c === 'w' ? pal.bg : pal.ink
      ctx.fill()
      ctx.strokeStyle = pal.ink
      ctx.lineWidth = Math.max(1, L.unit * 2)
      ctx.stroke()
      if (LETTER[k]) {
        ctx.fillStyle = c === 'w' ? pal.ink : pal.bg
        ctx.font = `600 ${r * 0.95}px ${font.body}`
        ctx.fillText(LETTER[k], x, y + r * 0.04)
      }
    }
  }

  // ---- the last move, ringed
  const last = o.game.moves[n - 1]
  if (last && o.style !== 'dots') {
    const [x, y] = at(last.to)
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = Math.max(1, L.unit * 3)
    ctx.beginPath(); ctx.arc(x, y, cell * 0.42, 0, Math.PI * 2); ctx.stroke()
  }

  if (listLines.length) {
    ctx.font = `400 ${listSize}px ${font.body}`
    ctx.fillStyle = rgba(pal.text, 0.72)
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    let y = by + S + pad + listSize * 2.2
    for (const line of listLines) { ctx.fillText(line, L.cx, y); y += listSize * 1.5 }
  }
  finishPoster(ctx, L, o, watermark)
}
