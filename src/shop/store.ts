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
  /** set when localStorage refused the last write: the value lives only in this page until a write succeeds */
  let memory: { value: T } | null = null

  const get = (): T => {
    if (memory) return memory.value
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
    try {
      localStorage.setItem(key, raw)
      memory = null
      cache = { raw, value }
    } catch (e) {
      // storage full or unavailable: keep the value for this page rather than losing it
      console.warn(`Could not save ${key} in this browser`, e)
      memory = { value }
    }
    listeners.forEach((fn) => fn())
  }
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    const onStorage = (e: StorageEvent) => { if (e.key === key) { memory = null; fn() } }
    window.addEventListener('storage', onStorage)
    return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage) }
  }
  const use = () => useSyncExternalStore(subscribe, get, () => fallback)
  return { get, set, use }
}
