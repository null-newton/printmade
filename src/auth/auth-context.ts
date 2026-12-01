import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

/** Result of the `account_access()` RPC (supabase/migrations/). */
export interface AccountAccess {
  suspended: boolean
  terms_accepted: boolean
}

export interface AuthContextValue {
  user: User | null
  /** True until the session (and, when logged in, the account access) is known. */
  loading: boolean
  access: AccountAccess | null
  accessError: string | null
  /** Logged in, terms accepted and not suspended. */
  canSave: boolean
  needsTerms: boolean
  refreshAccess: () => Promise<void>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null }>
  acceptTerms: () => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  /** Everything stored about this account, as JSON (GDPR access/portability). */
  exportData: () => Promise<{ data: unknown; error: string | null }>
  /** Re-checks the password, then permanently deletes the account and its saved designs. */
  deleteAccount: (password: string) => Promise<{ error: string | null }>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
