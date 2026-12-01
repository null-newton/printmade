-- Daily cleanup of old print files. Print API downloads an order's files within minutes
-- of the order being placed, so the bucket only has to keep:
--   * files still waiting in someone's cart (kept for 60 days after upload), and
--   * files of orders placed in the last 30 days (for support and reprints).
-- Supabase does not allow deleting storage objects with SQL, so pg_cron calls the
-- `cleanup-print-files` Edge Function, which removes them through the Storage API.
--
-- One-time setup after applying this migration (SQL Editor), with the same random
-- secret as the function's CLEANUP_SECRET (`supabase secrets set CLEANUP_SECRET=…`):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<the same random secret>', 'print_files_cleanup_secret');
begin;

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

/** Print files that may be deleted, oldest first. Called by the cleanup function only. */
create or replace function public.print_files_to_clean(max_rows integer default 500)
returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'print-files'
    and o.created_at < now() - interval '60 days'
    and not exists (
      select 1
      from public.shop_orders s
      cross join lateral jsonb_array_elements(s.items) i
      where i ->> 'printFile' = o.name
        and s.created_at > now() - interval '30 days'
    )
  order by o.created_at
  limit greatest(1, least(max_rows, 1000));
$$;

revoke all on function public.print_files_to_clean(integer) from public, anon, authenticated;
grant execute on function public.print_files_to_clean(integer) to service_role;

-- Every night at 03:17 UTC. Re-running this migration updates the job (same name).
select cron.schedule(
  'cleanup-print-files',
  '17 3 * * *',
  $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/cleanup-print-files',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'print_files_cleanup_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $job$
);

commit;
