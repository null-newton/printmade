// Deletes old print files from the `print-files` bucket. pg_cron calls it every night
// (supabase/migrations/202612010005_print_files_cleanup.sql); which files may go is
// decided by the SQL function public.print_files_to_clean.
//
// Secret: CLEANUP_SECRET, also stored in Vault as `print_files_cleanup_secret`. Calls
// without it in the x-cleanup-secret header are refused.
// POST {"dryRun": true} only counts what would be deleted (up to 1000).

import { admin } from '../_shared/printapi.ts'

const BATCH = 500, MAX_BATCHES = 40

/** Constant-time comparison, so the secret can't be guessed byte by byte. */
function sameSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const secret = Deno.env.get('CLEANUP_SECRET')
  if (!secret) return json({ error: 'CLEANUP_SECRET is not set' }, 500)
  if (!sameSecret(req.headers.get('x-cleanup-secret') ?? '', secret)) return json({ error: 'Forbidden' }, 403)

  const body = await req.json().catch(() => ({})) as { dryRun?: unknown }
  const db = admin()

  if (body.dryRun === true) {
    const { data, error } = await db.rpc('print_files_to_clean', { max_rows: 1000 })
    if (error) { console.error(error); return json({ error: 'Lookup failed' }, 500) }
    return json({ dryRun: true, wouldDelete: (data as string[]).length, sample: (data as string[]).slice(0, 10) })
  }

  let deleted = 0
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { data, error } = await db.rpc('print_files_to_clean', { max_rows: BATCH })
    if (error) { console.error('print_files_to_clean failed', error); return json({ error: 'Lookup failed', deleted }, 500) }
    const names = data as string[]
    if (names.length === 0) break
    const { data: removed, error: removeError } = await db.storage.from('print-files').remove(names)
    if (removeError) { console.error('remove failed', removeError); return json({ error: 'Remove failed', deleted }, 500) }
    deleted += removed?.length ?? 0
    // nothing removed although files were listed: stop rather than loop on the same names
    if (!removed?.length || names.length < BATCH) break
  }
  console.log(`cleanup-print-files: deleted ${deleted} file(s)`)
  return json({ deleted })
})
