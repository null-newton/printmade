import { THEMES, type Palette } from '../star-map/render'

export interface SkyStyleConfig { theme: string; font: string; paper: string; colors: Partial<Palette> }

export const skyPalette = (c: SkyStyleConfig): Palette => ({ ...(THEMES[c.theme] ?? THEMES.midnight).palette, ...c.colors })

/** Paper, frame, text block and watermark shared by these posters. */
export interface SkyLayout { W: number; H: number; margin: number; textH: number; unit: number; x: number; y: number; w: number; h: number; cx: number; cy: number }

export function skyLayout(W: number, H: number, poster: boolean): SkyLayout {
  const margin = Math.min(W, H) * 0.085
  const textH = poster ? Math.min(H * 0.21, W * 0.32) : 0
  const x = margin, y = margin, w = W - 2 * margin
  const h = H - 2 * margin - textH - (poster ? margin * 0.25 : 0)
  return { W, H, margin, textH, unit: Math.min(w, h) / 1000, x, y, w, h, cx: x + w / 2, cy: y + h / 2 }
}

/** "2016-06-18" → "18 June 2016" in the given locale. */
export function formatDate(date: string, locale: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const [y, mo, d] = date.split('-').map(Number)
  return y && mo && d ? new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(Date.UTC(y, mo - 1, d)) : ''
}
