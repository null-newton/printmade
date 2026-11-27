import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/auth-context'
import { BRAND } from '../lib/brand'
import { supabase } from '../lib/supabase'

const LOCAL_KEY = (id: string) => `${BRAND.slug}:config:${id}`

/**
 * `#/<poster>?sample` shows a poster with its default design: saved settings are
 * neither read nor written. The collection pages' preview images are made this way.
 */
export const isSample = () => /[?&]sample\b/.test(window.location.hash)

function readLocal<T>(id: string): Partial<T> {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY(id)) ?? '{}') as Partial<T> } catch { return {} }
}

/**
 * Settings object that lives in the shared `utility_configs` table (same row
 * as Toolbox's tool) for logged-in users, and in localStorage for guests.
 * When a guest logs in to an account without saved settings, their current
 * design is kept and becomes the account's on the next change.
 */
export function useCloudConfig<T extends Record<string, unknown>>(appId: string, defaults: T, debounceMs = 800) {
  const { user, loading: authLoading, canUseApp } = useAuth()
  const canSave = canUseApp(appId)
  const defaultsRef = useRef(defaults)
  const [sample] = useState(isSample)
  const [config, setState] = useState<T>(() => (sample ? defaults : { ...defaults, ...readLocal<T>(appId) }))
  const [loading, setLoading] = useState(!sample)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const target = useRef<{ userId: string | null; canSave: boolean }>({ userId: null, canSave: false })
  useEffect(() => { target.current = { userId: user?.id ?? null, canSave } }, [user?.id, canSave])

  useEffect(() => {
    if (sample) return
    if (authLoading) return
    if (!user) { setState({ ...defaultsRef.current, ...readLocal<T>(appId) }); setLoading(false); return }
    let cancelled = false
    setLoading(true)
    supabase.from('utility_configs').select('config').eq('utility_id', appId).maybeSingle().then(({ data, error: e }) => {
      if (cancelled) return
      if (e) setError(e.message)
      else if (data?.config) setState({ ...defaultsRef.current, ...(data.config as Partial<T>) })
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [user, authLoading, appId, sample])

  const persist = useCallback(async (next: T) => {
    if (sample) return
    const { userId, canSave: allowed } = target.current
    if (!userId) {
      try { localStorage.setItem(LOCAL_KEY(appId), JSON.stringify(next)) } catch { /* private mode: keep in memory */ }
      return
    }
    if (!allowed) return
    setSaving(true)
    const { error: e } = await supabase.from('utility_configs').upsert({ user_id: userId, utility_id: appId, config: next }, { onConflict: 'user_id,utility_id' })
    setError(e?.message ?? null)
    setSaving(false)
  }, [appId, sample])

  const setConfig = useCallback((updater: Partial<T> | ((prev: T) => T)) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void persist(next), debounceMs)
      return next
    })
  }, [persist, debounceMs])

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  return { config, setConfig, loading, saving, error }
}
