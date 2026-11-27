import { useCallback, useSyncExternalStore } from 'react'
import { BRAND } from '../lib/brand'
import type { Mockup } from '../posters/print'

/**
 * The preview frame around the poster on the stage is a preference of the
 * visitor, not part of a design: one choice, remembered in this browser and
 * shared by every poster type (and every open tab).
 */
const KEY = `${BRAND.slug}:mockup`
const VALUES: Mockup[] = ['none', 'black', 'oak', 'white']
const listeners = new Set<() => void>()

function read(): Mockup {
  try {
    const v = localStorage.getItem(KEY) as Mockup | null
    return v && VALUES.includes(v) ? v : 'black'
  } catch { return 'black' }
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) fn() }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage) }
}

export function useMockup(): [Mockup, (m: Mockup) => void] {
  const value = useSyncExternalStore(subscribe, read, () => 'black' as Mockup)
  const set = useCallback((m: Mockup) => {
    try { localStorage.setItem(KEY, m) } catch { /* private mode: keep for this page only */ }
    listeners.forEach((fn) => fn())
  }, [])
  return [value, set]
}
