-- The print shop: the `print-files` bucket the browser uploads print-ready PDFs to,
-- and `shop_orders`, written only by the `shop` and `printapi-webhook` Edge Functions
-- (service role). Print API remains the source of truth for an order's status.
begin;

-- Print files: anyone may upload a PDF (guests can order too), nobody may list, read,
-- replace or delete through the API. The `shop` function signs a URL for Print API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('print-files', 'print-files', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy print_files_upload on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'print-files'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,120}\.pdf$'
  );

-- Orders. `id` is Printmade's own unguessable id (also sent to Print API as the order's
-- id); `printapi_id` is the id Print API uses. Orders outlive the account that placed
-- them (bookkeeping), so deleting an account only unlinks them.
create table public.shop_orders (
  id text primary key,
  printapi_id text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  email text not null,
  items jsonb not null,
  shipping_address jsonb not null,
  expected_total numeric(10, 2) not null,
  amount numeric(10, 2),
  checkout_status text check (checkout_status in ('Open', 'Successful', 'Cancelled')),
  status text not null check (status in ('Created', 'Processing', 'Shipped', 'Cancelled')),
  payment_url text,
  tracking_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shop_orders_user on public.shop_orders (user_id, created_at desc);

alter table public.shop_orders enable row level security;
revoke all on public.shop_orders from anon, authenticated;
grant select on public.shop_orders to authenticated;
create policy read_own_orders on public.shop_orders for select to authenticated using (user_id = auth.uid());

-- GDPR export now includes the account's orders.
create or replace function public.export_own_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid = auth.uid(); result jsonb;
begin
  if actor is null then raise exception 'Sign in to export your data' using errcode = '42501'; end if;
  select jsonb_build_object(
    'exported_at', now(),
    'account', jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at),
    'profile', (select to_jsonb(a) from public.accounts a where a.user_id = actor),
    'legal_acceptances', coalesce((select jsonb_agg(to_jsonb(l) order by l.accepted_at) from public.legal_acceptances l where l.user_id = actor), '[]'::jsonb),
    'poster_settings', coalesce((select jsonb_agg(to_jsonb(p) order by p.poster_id) from public.poster_settings p where p.user_id = actor), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(to_jsonb(o) - 'payment_url' order by o.created_at) from public.shop_orders o where o.user_id = actor), '[]'::jsonb)
  ) into result from auth.users u where u.id = actor;
  if result is null then raise exception 'Account unavailable' using errcode = '42501'; end if;
  return result;
end; $$;

commit;
