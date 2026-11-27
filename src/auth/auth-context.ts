import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

/** Subset of Toolbox's `account_access()` RPC result that this site needs. */
export interface AccountAccess {
  role: 'free' | 'pro' | 'master'
  suspended: boolean
  terms_accepted: boolean
  apps: { app_id: string; allowed: boolean; max_bytes: number | null; used_bytes: number }[]
}

export interface AuthContextValue {
  user: User | null
  /** True until the session (and, when logged in, the account access) is known. */
  loading: boolean
  access: AccountAccess | null
  accessError: string | null
  /** Logged in, terms accepted and not suspended. */
  canSave: boolean
  /** canSave and the given app (poster type) is not blocked for this account. */
  canUseApp: (appId: string) => boolean
  needsTerms: boolean
  refreshAccess: () => Promise<void>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null }>
  acceptTerms: () => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
