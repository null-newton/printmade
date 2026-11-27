import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { PRIVACY_VERSION, TERMS_VERSION, isSupabaseConfigured, supabase } from '../lib/supabase'
import { AuthContext, type AccountAccess } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [accessState, setAccessState] = useState<{ userId: string; access: AccountAccess | null; error: string | null } | null>(null)
  const currentUser = useRef<string | undefined>(undefined)
  useEffect(() => { currentUser.current = session?.user.id }, [session?.user.id])

  const refreshAccess = useCallback(async () => {
    const userId = currentUser.current
    if (!userId) return
    const { data, error } = await supabase.rpc('account_access')
    if (currentUser.current !== userId) return
    setAccessState({ userId, access: data as AccountAccess | null, error: error?.message ?? (!data ? 'Account settings unavailable.' : null) })
  }, [])

  useEffect(() => {
    if (!session?.user.id) return
    void refreshAccess()
    const onFocus = () => void refreshAccess()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [session?.user.id, refreshAccess])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  const resolved = accessState?.userId === session?.user.id ? accessState : null
  const access = resolved?.access ?? null
  const canSave = Boolean(session && access && !access.suspended && access.terms_accepted)
  const canUseApp = (appId: string) => {
    const rule = access?.apps.find((a) => a.app_id === appId)
    return canSave && (rule ? rule.allowed : true)
  }

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null,
      loading: loading || Boolean(session && !resolved),
      access,
      accessError: resolved?.error ?? null,
      canSave,
      canUseApp,
      needsTerms: Boolean(session && access && !access.terms_accepted),
      refreshAccess,
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return { error: error?.message ?? null }
      },
      signUp: async (email, password) => {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, adult_attested: true },
          },
        })
        return { error: error?.message ?? null }
      },
      acceptTerms: async () => {
        const { error } = await supabase.rpc('accept_current_terms', { p_adult: true, p_terms_version: TERMS_VERSION, p_privacy_version: PRIVACY_VERSION })
        if (!error) await refreshAccess()
        return { error: error?.message ?? null }
      },
      signOut: async () => { await supabase.auth.signOut() },
    }}>
      {children}
    </AuthContext.Provider>
  )
}
