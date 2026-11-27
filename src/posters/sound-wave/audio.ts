import { hash128, rng } from '../personal/art'

/** A sound reduced to its loudness: `peaks` holds one value per slice of the whole file, 0–1000. */
export interface Wave { name: string; duration: number; peaks: number[] }

export const SLICES = 4000

/** Decode an audio file (mp3, m4a, wav, ogg… whatever the browser plays) into a Wave. */
export async function readAudio(data: ArrayBuffer, name: string): Promise<Wave> {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ac = new AC()
  try {
    const buf = await ac.decodeAudioData(data)
    const len = buf.length
    if (!len) throw new Error('empty')
    const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i))
    const n = Math.min(SLICES, len)
    const raw = new Float64Array(n)
    for (let s = 0; s < n; s++) {
      const a = Math.floor((s * len) / n), b = Math.max(a + 1, Math.floor(((s + 1) * len) / n))
      // stride through long slices: loudness doesn't need every sample
      const stride = Math.max(1, Math.floor((b - a) / 2048))
      let sum = 0, count = 0
      for (let i = a; i < b; i += stride) {
        let v = 0
        for (const c of chans) v += c[i]
        v /= chans.length
        sum += v * v; count++
      }
      raw[s] = Math.sqrt(sum / count)
    }
    let max = 0
    for (const v of raw) max = Math.max(max, v)
    return { name, duration: buf.duration, peaks: Array.from(raw, (v) => (max ? Math.round((v / max) * 1000) : 0)) }
  } finally { void ac.close() }
}

/** `n` bar heights (0–1) for the part of the wave between `start` and `end` (fractions of its length). */
export function resample(peaks: number[], start: number, end: number, n: number): number[] {
  const N = peaks.length
  if (!N || n < 1) return []
  const a = Math.max(0, Math.min(1, start)) * N, b = Math.max(a + 1e-6, Math.min(1, end) * N)
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const s = a + ((b - a) * i) / n, e = a + ((b - a) * (i + 1)) / n
    if (e - s >= 1) {
      let m = 0
      for (let k = Math.floor(s); k < Math.min(N, Math.ceil(e)); k++) m = Math.max(m, peaks[k])
      out.push(m)
    } else {
      const c = Math.min(N - 1, Math.max(0, (s + e) / 2 - 0.5)), k = Math.floor(c), f = c - k
      out.push(peaks[k] * (1 - f) + (peaks[Math.min(N - 1, k + 1)] ?? 0) * f)
    }
  }
  const max = Math.max(...out)
  return out.map((v) => (max ? (v / max) ** 0.85 : 0))
}

/** A made-up spoken phrase, so the poster isn't empty before an upload. */
export function demoWave(): Wave {
  const r = rng(hash128('printmade voice note'))
  const peaks = new Array<number>(SLICES).fill(0)
  let t = 40
  while (t < SLICES - 60) {
    // words: a few syllables, then a pause
    const syllables = 1 + Math.floor(r() * 4)
    for (let s = 0; s < syllables && t < SLICES - 60; s++) {
      const len = 40 + r() * 80, amp = 0.35 + r() * 0.65
      for (let i = 0; i < len; i++) {
        const k = Math.round(t + i)
        if (k >= SLICES) break
        const env = Math.sin((Math.PI * i) / len) ** 0.7
        peaks[k] = Math.max(peaks[k], amp * env * (0.75 + 0.25 * r()))
      }
      t += len * (0.8 + r() * 0.3)
    }
    t += 25 + r() * 110
  }
  for (let i = 0; i < SLICES; i++) peaks[i] = Math.round(Math.min(1, peaks[i] + 0.02 * r()) * 1000)
  return { name: '', duration: 9.4, peaks }
}

export function fmtTime(s: number) {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}
