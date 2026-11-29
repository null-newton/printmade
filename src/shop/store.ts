import { useSyncExternalStore } from 'react'
import { BRAND } from '../lib/brand'

/**
 * A small value kept in localStorage and shared live by every component (and
 * every open tab) that reads it: the cart and the list of orders placed here.
 */
export function localStore<T>(name: string, fallback: T) {
  const key = `${BRAND.slug}:${name}`
  const listeners = new Set<() => void>()
  let cache: { raw: string | null; value: T } | null = null

  const get = (): T => {
    let raw: string | null = null
    try { raw = localStorage.getItem(key) } catch { /* private mode */ }
    if (cache && cache.raw === raw) return cache.value
    let value = fallback
    try { if (raw) value = JSON.parse(raw) as T } catch { /* corrupt: start over */ }
    cache = { raw, value }
    return value
  }
  const set = (next: T | ((v: T) => T)) => {
    const value = typeof next === 'function' ? (next as (v: T) => T)(get()) : next
    const raw = JSON.stringify(value)
    try { localStorage.setItem(key, raw) } catch { /* storage full or unavailable: keep for this page */ }
    cache = { raw, value }
    listeners.forEach((fn) => fn())
  }
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    const onStorage = (e: StorageEvent) => { if (e.key === key) fn() }
    window.addEventListener('storage', onStorage)
    return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage) }
  }
  const use = () => useSyncExternalStore(subscribe, get, () => fallback)
  return { get, set, use }
}
