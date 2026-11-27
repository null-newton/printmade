import { createClient } from '@supabase/supabase-js'

// `|| undefined`: CI passes unset secrets as empty strings, and createClient('') throws at import time (blank page).
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || undefined
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || undefined

/**
 * Printmade shares Toolbox's Supabase project: the same accounts, terms
 * acceptance, access rules and `utility_configs` rows. Each poster type saves
 * under its own utility_id (see src/posters/registry.ts); the star map uses
 * 'star-map', so a design saved here also shows up in Toolbox and vice versa.
 * Without credentials the studio still works; saving falls back to this browser.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = createClient(supabaseUrl ?? 'https://placeholder.supabase.co', supabaseAnonKey ?? 'placeholder-anon-key')

/** Toolbox hosts account management and the legal documents for the shared account. */
export const ACCOUNT_SITE = ((import.meta.env.VITE_ACCOUNT_SITE as string | undefined) || 'https://toolbox.zacsvae.com').replace(/\/$/, '')
export const LEGAL = {
  terms: `${ACCOUNT_SITE}/#/terms`,
  privacy: `${ACCOUNT_SITE}/#/privacy`,
  account: `${ACCOUNT_SITE}/#/account`,
  dataControls: `${ACCOUNT_SITE}/#/account/privacy`,
}

/**
 * Must match TERMS_VERSION / PRIVACY_VERSION in toolbox/src/legal/content.ts.
 * When Toolbox publishes new terms, update these too so new sign-ups here
 * record the right versions.
 */
export const TERMS_VERSION = '2026-10-09.2'
export const PRIVACY_VERSION = '2026-10-09'
