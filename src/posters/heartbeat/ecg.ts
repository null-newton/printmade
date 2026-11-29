import { hash128, rng } from '../personal/art'

/** A recorded ECG, cleaned and kept at `rate` samples a second (values in µV, rounded). */
export interface Recording { name: string; rate: number; samples: number[]; bpm: number | null }

/** What the poster draws: one value per sample, 0 = baseline, 1 ≈ the tallest R wave. */
export const KEEP_RATE = 250

/**
 * One heartbeat over t ∈ [0, 1): P wave, QRS complex and T wave as Gaussian bumps
 * (a simplified McSharry-style model), so the line reads as a real trace.
 */
function beatAt(t: number, v: { p: number; r: number; t: number; s: number }) {
  const g = (mu: number, sd: number, a: number) => a * Math.exp(-(((t - mu) / sd) ** 2) / 2)
  return g(0.16, 0.026, 0.11 * v.p) + g(0.315, 0.007, -0.13) + g(0.34, 0.0085, 1.0 * v.r) + g(0.367, 0.009, -0.28 * v.s) + g(0.6, 0.045, 0.27 * v.t)
}

/**
 * A synthetic trace of `beats` heartbeats at `bpm`, `perBeat` samples each, with
 * the small beat-to-beat changes a real heart has (seeded, so it never jitters).
 */
export function synthTrace(beats: number, bpm: number, perBeat: number, seed: string): number[] {
  const r = rng(hash128(`heartbeat ${seed}`))
  const out: number[] = []
  // a faster heart has a shorter QT: squeeze the T wave towards the QRS a little
  const squeeze = Math.min(1.15, Math.max(0.85, Math.sqrt(75 / bpm)))
  for (let b = 0; b < beats; b++) {
    const v = { p: 0.85 + 0.3 * r(), r: 0.9 + 0.12 * r(), t: 0.85 + 0.3 * r(), s: 0.8 + 0.4 * r() }
    for (let i = 0; i < perBeat; i++) {
      const t = i / perBeat
      const tt = t < 0.34 ? t : 0.34 + (t - 0.34) * squeeze
      out.push(beatAt(tt, v))
    }
  }
  return out
}

/**
 * Read an ECG exported as CSV, such as the ones in an Apple Health export
 * (electrocardiograms/ecg_*.csv: a few header lines, "Sample Rate,512 Hertz", then one
 * value per line). Baseline wander is taken out and the rate brought down to 250 Hz.
 */
export function parseEcgCsv(text: string, name: string): Recording {
  const lines = text.split(/\r?\n/)
  let rate = 0
  const raw: number[] = []
  for (const line of lines) {
    const hz = /(\d+(?:[.,]\d+)?)\s*(?:hertz|hz)\b/i.exec(line)
    if (hz && !rate && raw.length === 0) { rate = Number(hz[1].replace(',', '.')); continue }
    const m = /^\s*"?(-?\d+(?:[.,]\d+)?)"?\s*(?:[,;]\s*"?-?\d.*)?$/.exec(line)
    if (m) raw.push(Number(m[1].replace(',', '.')))
  }
  if (!rate) rate = 512
  if (raw.length < rate * 2) throw new Error('too short')
  // bring the rate down by averaging
  const step = rate / KEEP_RATE
  const down: number[] = []
  if (step > 1) for (let x = 0; x + step <= raw.length; x += step) {
    let s = 0, n = 0
    for (let k = Math.floor(x); k < Math.floor(x + step); k++) { s += raw[k]; n++ }
    down.push(s / Math.max(1, n))
  } else down.push(...raw)
  const outRate = step > 1 ? KEEP_RATE : rate
  // baseline: a 0.6 s moving median would be ideal; a moving mean of the same span is close enough
  const half = Math.round(outRate * 0.3)
  const prefix = [0]
  for (const v of down) prefix.push(prefix[prefix.length - 1] + v)
  const samples = down.map((v, i) => {
    const a = Math.max(0, i - half), b = Math.min(down.length, i + half + 1)
    return Math.round(v - (prefix[b] - prefix[a]) / (b - a))
  })
  return { name, rate: outRate, samples, bpm: heartRate(samples, outRate) }
}

/** Beats per minute from the R peaks (median beat-to-beat time), or null when unclear. */
export function heartRate(samples: number[], rate: number): number | null {
  const sorted = [...samples].sort((a, b) => a - b)
  const hi = sorted[Math.floor(sorted.length * 0.995)]
  const lo = sorted[Math.floor(sorted.length * 0.005)]
  // the R waves are the tallest deflection; some leads record them upside down
  const sign = Math.abs(lo) > Math.abs(hi) * 1.3 ? -1 : 1
  const thr = 0.55 * (sign > 0 ? hi : -lo)
  const peaks: number[] = []
  const gap = Math.round(rate * 0.28)
  for (let i = 1; i < samples.length - 1; i++) {
    const v = sign * samples[i]
    if (v < thr || v < sign * samples[i - 1] || v < sign * samples[i + 1]) continue
    if (peaks.length && i - peaks[peaks.length - 1] < gap) {
      if (v > sign * samples[peaks[peaks.length - 1]]) peaks[peaks.length - 1] = i
      continue
    }
    peaks.push(i)
  }
  if (peaks.length < 3) return null
  const rr = peaks.slice(1).map((p, i) => (p - peaks[i]) / rate).sort((a, b) => a - b)
  const bpm = 60 / rr[Math.floor(rr.length / 2)]
  return bpm > 25 && bpm < 240 ? Math.round(bpm) : null
}

/** The part of a recording between `start` and `start + seconds`, scaled so the R waves reach 1. */
export function recordingWindow(rec: Recording, start: number, seconds: number): number[] {
  const a = Math.max(0, Math.floor(start * rec.rate))
  const b = Math.min(rec.samples.length, a + Math.max(1, Math.round(seconds * rec.rate)))
  const part = rec.samples.slice(a, b)
  const sorted = [...part].sort((x, y) => x - y)
  const hi = sorted[Math.floor(sorted.length * 0.998)] ?? 1
  const lo = sorted[Math.floor(sorted.length * 0.002)] ?? -1
  const sign = Math.abs(lo) > Math.abs(hi) * 1.3 ? -1 : 1
  const scale = Math.max(1, sign > 0 ? hi : -lo)
  return part.map((v) => (sign * v) / scale)
}
