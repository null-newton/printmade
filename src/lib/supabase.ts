import { createClient } from '@supabase/supabase-js'

// `|| undefined`: CI passes unset secrets as empty strings, and createClient('') throws at import time (blank page).
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || undefined
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || undefined

/**
 * Printmade's own Supabase project (schema in supabase/migrations/): accounts, terms
 * acceptance and saved designs in `poster_settings`, one row per poster type's appId
 * (see src/posters/registry.ts). Without credentials the studio still works; saving
 * falls back to this browser.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = createClient(supabaseUrl ?? 'https://placeholder.supabase.co', supabaseAnonKey ?? 'placeholder-anon-key')
