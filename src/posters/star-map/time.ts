export const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function allTimeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['UTC', 'Europe/London', 'Europe/Brussels', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']
  }
}

const cache = new Map<string, Intl.DateTimeFormat>()
function formatter(tz: string) {
  let f = cache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    cache.set(tz, f)
  }
  return f
}

/** Offset of `tz` from UTC at instant `ms`, in minutes. */
export function zoneOffset(tz: string, ms: number): number {
  const p = Object.fromEntries(formatter(tz).formatToParts(ms).map((x) => [x.type, Number(x.value)]))
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second)
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000)
}

/** Wall-clock "YYYY-MM-DDTHH:mm" in `tz` → UTC timestamp. */
export function zonedToUtc(wall: string, tz: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(wall)
  if (!m) return NaN
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  let ms = guess - zoneOffset(tz, guess) * 60000
  ms = guess - zoneOffset(tz, ms) * 60000
  return ms
}

const pad = (n: number) => String(n).padStart(2, '0')

export function wallNow(tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(Date.now()).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

export function dms(v: number, pos: string, neg: string) {
  const a = Math.abs(v)
  const d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 60)
  return `${d}°${pad(m)}′${pad(s === 60 ? 59 : s)}″${v >= 0 ? pos : neg}`
}
