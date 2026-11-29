/**
 * Just enough chess to replay a game written in PGN / algebraic notation: a board,
 * the pieces' moves (castling, en passant, promotion) and the check rule, so each
 * written move ("Nbd7", "exd5", "O-O-O", "e8=Q+") can be turned into its squares.
 */

export type Color = 'w' | 'b'
export type Kind = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K'
interface Piece { c: Color; k: Kind }
/** square index 0–63: a1 = 0, h1 = 7, a8 = 56 */
type Board = (Piece | null)[]

export interface Move {
  from: number; to: number; color: Color; piece: Kind
  capture: boolean; check: boolean; mate: boolean; castle: boolean; promotion: Kind | null
  san: string
}

export interface Game {
  tags: Record<string, string>
  moves: Move[]
  /** the board after the last move: [square, color, kind] */
  final: [number, Color, Kind][]
  result: string
  /** the first move that could not be read, if any (the game stops there) */
  error: string | null
}

const file = (s: number) => s % 8
const rank = (s: number) => Math.floor(s / 8)
const sq = (f: number, r: number) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1)
export const squareName = (s: number) => 'abcdefgh'[file(s)] + (rank(s) + 1)

function startBoard(): Board {
  const b: Board = new Array(64).fill(null)
  const back: Kind[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
  for (let f = 0; f < 8; f++) {
    b[sq(f, 0)] = { c: 'w', k: back[f] }; b[sq(f, 1)] = { c: 'w', k: 'P' }
    b[sq(f, 7)] = { c: 'b', k: back[f] }; b[sq(f, 6)] = { c: 'b', k: 'P' }
  }
  return b
}

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/** Can the piece on `from` reach `to` by its own movement (ignoring checks)? */
function reaches(b: Board, from: number, to: number, ep: number): boolean {
  const p = b[from]
  if (!p || from === to) return false
  const target = b[to]
  if (target && target.c === p.c) return false
  const df = file(to) - file(from), dr = rank(to) - rank(from)
  const slide = (dirs: number[][]) => dirs.some(([x, y]) => {
    for (let s = 1; s < 8; s++) {
      const t = sq(file(from) + x * s, rank(from) + y * s)
      if (t < 0) return false
      if (t === to) return true
      if (b[t]) return false
    }
    return false
  })
  switch (p.k) {
    case 'N': return KNIGHT.some(([x, y]) => x === df && y === dr)
    case 'K': return Math.abs(df) <= 1 && Math.abs(dr) <= 1
    case 'R': return slide(ROOK)
    case 'B': return slide(BISHOP)
    case 'Q': return slide(ROOK) || slide(BISHOP)
    case 'P': {
      const dir = p.c === 'w' ? 1 : -1
      if (df === 0) {
        if (target) return false
        if (dr === dir) return true
        const home = p.c === 'w' ? 1 : 6
        return dr === 2 * dir && rank(from) === home && !b[sq(file(from), rank(from) + dir)]
      }
      return Math.abs(df) === 1 && dr === dir && (!!target || to === ep)
    }
  }
}

function attacked(b: Board, s: number, by: Color) {
  for (let i = 0; i < 64; i++) {
    const p = b[i]
    if (!p || p.c !== by) continue
    if (p.k === 'P') {
      const dir = by === 'w' ? 1 : -1
      if (rank(s) - rank(i) === dir && Math.abs(file(s) - file(i)) === 1) return true
    } else if (reaches(b, i, s, -1)) return true
  }
  return false
}

const kingOf = (b: Board, c: Color) => b.findIndex((p) => p?.c === c && p.k === 'K')
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')

/** Play from → to on a copy of the board (en passant and promotion included). */
function play(b: Board, from: number, to: number, ep: number, promo: Kind | null): Board {
  const n = b.slice()
  const p = n[from]!
  if (p.k === 'P' && to === ep && !n[to]) n[sq(file(to), rank(from))] = null
  n[to] = promo ? { c: p.c, k: promo } : p
  n[from] = null
  return n
}

const SAN = /^([NBRQK])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=?([NBRQ]))?$/

/** Split a PGN into its tag pairs and move tokens (comments, variations and NAGs dropped). */
function tokens(pgn: string) {
  const tags: Record<string, string> = {}
  const body = pgn.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k: string, v: string) => { tags[k] = v; return ' ' })
  let text = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ')
  // nested variations
  for (let i = 0; i < 10 && /\([^()]*\)/.test(text); i++) text = text.replace(/\([^()]*\)/g, ' ')
  const list = text.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean)
  let result = tags.Result ?? ''
  const moves: string[] = []
  for (const tok of list) {
    if (/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(tok)) { result = tok; continue }
    moves.push(tok)
  }
  return { tags, moves, result }
}

export function parseGame(pgn: string): Game {
  const { tags, moves: words, result } = tokens(pgn)
  let b = startBoard()
  let turn: Color = 'w'
  let ep = -1
  const castled = { w: { k: true, q: true }, b: { k: true, q: true } }
  const moves: Move[] = []
  for (const word of words) {
    const clean = word.replace(/[!?]+$/, '').replace(/[+#]+$/, '').replace(/0/g, 'O')
    const back = turn === 'w' ? 0 : 7
    let from: number, to: number, castle = false
    if (clean === 'O-O' || clean === 'O-O-O') {
      const long = clean === 'O-O-O'
      from = sq(4, back); to = sq(long ? 2 : 6, back); castle = true
      const rookFrom = sq(long ? 0 : 7, back), rookTo = sq(long ? 3 : 5, back)
      const path = long ? [1, 2, 3] : [5, 6]
      const ok = b[from]?.k === 'K' && b[rookFrom]?.k === 'R' && path.every((f) => !b[sq(f, back)])
        && ![4, long ? 3 : 5, long ? 2 : 6].some((f) => attacked(b, sq(f, back), other(turn)))
        && (long ? castled[turn].q : castled[turn].k)
      if (!ok) return { tags, moves, final: finalOf(b), result, error: word }
      const n = b.slice()
      n[to] = n[from]; n[from] = null; n[rookTo] = n[rookFrom]; n[rookFrom] = null
      b = n
      ep = -1
    } else {
      const m = SAN.exec(clean)
      if (!m) return { tags, moves, final: finalOf(b), result, error: word }
      const kind = (m[1] ?? 'P') as Kind
      const fromFile = m[2] ? m[2].charCodeAt(0) - 97 : -1
      const fromRank = m[3] ? Number(m[3]) - 1 : -1
      to = sq(m[5].charCodeAt(0) - 97, Number(m[5][1]) - 1)
      const promo = (m[6] as Kind | undefined) ?? null
      const candidates: number[] = []
      for (let i = 0; i < 64; i++) {
        const p = b[i]
        if (!p || p.c !== turn || p.k !== kind) continue
        if (fromFile >= 0 && file(i) !== fromFile) continue
        if (fromRank >= 0 && rank(i) !== fromRank) continue
        if (!reaches(b, i, to, ep)) continue
        const next = play(b, i, to, ep, promo)
        if (attacked(next, kingOf(next, turn), other(turn))) continue
        candidates.push(i)
      }
      if (candidates.length !== 1) return { tags, moves, final: finalOf(b), result, error: word }
      from = candidates[0]
      const capture = !!b[to] || (kind === 'P' && to === ep)
      const nextEp = kind === 'P' && Math.abs(rank(to) - rank(from)) === 2 ? sq(file(from), (rank(from) + rank(to)) / 2) : -1
      b = play(b, from, to, ep, promo)
      ep = nextEp
      moves.push({ from, to, color: turn, piece: kind, capture, check: false, mate: false, castle: false, promotion: promo, san: word.replace(/[!?]+$/, '') })
    }
    if (castle) moves.push({ from, to, color: turn, piece: 'K', capture: false, check: false, mate: false, castle: true, promotion: null, san: word.replace(/[!?]+$/, '') })
    // castling rights go when the king or a rook moves (or a rook is taken)
    for (const c of ['w', 'b'] as Color[]) {
      const r = c === 'w' ? 0 : 7
      if (b[sq(4, r)]?.k !== 'K' || b[sq(4, r)]?.c !== c) { castled[c].k = false; castled[c].q = false }
      if (b[sq(7, r)]?.k !== 'R' || b[sq(7, r)]?.c !== c) castled[c].k = false
      if (b[sq(0, r)]?.k !== 'R' || b[sq(0, r)]?.c !== c) castled[c].q = false
    }
    const last = moves[moves.length - 1]
    last.check = attacked(b, kingOf(b, other(turn)), turn)
    last.mate = /#$/.test(word.replace(/[!?]+$/, ''))
    turn = other(turn)
  }
  return { tags, moves, final: finalOf(b), result, error: null }
}

function finalOf(b: Board): [number, Color, Kind][] {
  const out: [number, Color, Kind][] = []
  b.forEach((p, i) => p && out.push([i, p.c, p.k]))
  return out
}

/** Well-known games to start from. */
export const FAMOUS: { id: string; name: { en: string; nl: string }; pgn: string }[] = [
  {
    id: 'opera', name: { en: 'The Opera Game · Morphy, 1858', nl: 'De Operapartij · Morphy, 1858' },
    pgn: `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'immortal', name: { en: 'The Immortal Game · Anderssen, 1851', nl: 'De Onsterfelijke Partij · Anderssen, 1851' },
    pgn: `[Event "London"]
[Site "London ENG"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`,
  },
  {
    id: 'evergreen', name: { en: 'The Evergreen Game · Anderssen, 1852', nl: 'De Groenblijvende Partij · Anderssen, 1852' },
    pgn: `[Event "Berlin"]
[Site "Berlin GER"]
[Date "1852.??.??"]
[White "Adolf Anderssen"]
[Black "Jean Dufresne"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7# 1-0`,
  },
  {
    id: 'scholar', name: { en: "Scholar's mate", nl: 'Herdersmat' },
    pgn: `[White "White"]
[Black "Black"]
[Result "1-0"]

1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0`,
  },
]
