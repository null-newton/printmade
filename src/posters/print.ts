import type { CSSProperties } from 'react'

/** Paper sizes every poster type can be exported at (millimetres). */
export const PAPERS: Record<string, { label: string; w: number; h: number }> = {
  a4: { label: 'A4 · 21 × 29.7 cm', w: 210, h: 297 },
  '30x40': { label: '30 × 40 cm', w: 300, h: 400 },
  a3: { label: 'A3 · 29.7 × 42 cm', w: 297, h: 420 },
  '40x50': { label: '40 × 50 cm', w: 400, h: 500 },
  a2: { label: 'A2 · 42 × 59.4 cm', w: 420, h: 594 },
  '50x70': { label: '50 × 70 cm', w: 500, h: 700 },
  letter: { label: 'US Letter · 8.5 × 11 in', w: 215.9, h: 279.4 },
  '8x10': { label: '8 × 10 in', w: 203.2, h: 254 },
  '12x16': { label: '12 × 16 in', w: 304.8, h: 406.4 },
  '18x24': { label: '18 × 24 in', w: 457.2, h: 609.6 },
  sq30: { label: '30 × 30 cm', w: 300, h: 300 },
  sq40: { label: '40 × 40 cm', w: 400, h: 400 },
  sq50: { label: '50 × 50 cm', w: 500, h: 500 },
  sq60: { label: '60 × 60 cm', w: 600, h: 600 },
}

/** Frame drawn around the preview on the stage (not part of the exported file). */
export type Mockup = 'none' | 'black' | 'oak' | 'white'

export const MOCKUP_STYLE: Record<Mockup, CSSProperties> = {
  none: {},
  black: { padding: '2.2%', background: 'linear-gradient(145deg,#2a2a2d,#0d0d0f)' },
  oak: { padding: '2.2%', background: 'linear-gradient(145deg,#c9a57a,#a47e52 45%,#c19a6b 70%,#8f6b42)' },
  white: { padding: '2.2%', background: 'linear-gradient(145deg,#ffffff,#ece8e1)' },
}
