-- Printmade's own Supabase project: accounts, terms acceptance, saved poster designs,
-- data export and account deletion. Run once on a fresh project (Dashboard → SQL Editor,
-- or `supabase db push`). Before Printmade had its own project it borrowed Toolbox's
-- accounts and `utility_configs` table; nothing here depends on Toolbox.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The Terms of Sale & Use and Privacy Policy versions an account must have accepted.
-- Keep equal to TERMS_VERSION / PRIVACY_VERSION in src/legal/content.ts. When the
-- documents change, bump both there and here (in a new migration):
--   update private.current_legal set terms_version = '…', privacy_version = '…';
-- Logged-in users are then asked to accept again before their designs save.
create table private.current_legal (
  id boolean primary key default true check (id),
  terms_version text not null,
  privacy_version text not null
);
insert into private.current_legal (terms_version, privacy_version) values ('2026-12-01', '2026-12-01');
alter table private.current_legal enable row level security;
revoke all on private.current_legal from public, anon, authenticated;

-- One row per user. `suspended` is set by hand in the dashboard; a suspended account
-- can still read, export and delete its data, but not save.
create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.legal_acceptances (
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  adult_attested boolean not null check (adult_attested),
  accepted_at timestamptz not null default now(),
  primary key (user_id, terms_version, privacy_version)
);

alter table public.accounts enable row level security;
alter table public.legal_acceptances enable row level security;
revoke all on public.accounts, public.legal_acceptances from anon, authenticated;
grant select on public.accounts, public.legal_acceptances to authenticated;
create policy read_own_account on public.accounts for select to authenticated using (user_id = auth.uid());
create policy read_own_acceptances on public.legal_acceptances for select to authenticated using (user_id = auth.uid());

create function private.terms_accepted(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.legal_acceptances l join private.current_legal c
      on l.terms_version = c.terms_version and l.privacy_version = c.privacy_version
    where l.user_id = p_user and l.adult_attested
  );
$$;

-- New sign-ups get an account row, and their acceptance is recorded when the sign-up
-- form sent the current versions (see signUp in src/auth/AuthProvider.tsx).
create function private.new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c private.current_legal;
begin
  insert into public.accounts (user_id) values (new.id) on conflict do nothing;
  select * into c from private.current_legal;
  if new.raw_user_meta_data->>'terms_version' = c.terms_version
     and new.raw_user_meta_data->>'privacy_version' = c.privacy_version
     and new.raw_user_meta_data->>'adult_attested' = 'true' then
    insert into public.legal_acceptances (user_id, terms_version, privacy_version, adult_attested)
    values (new.id, c.terms_version, c.privacy_version, true) on conflict do nothing;
  end if;
  return new;
end; $$;
create trigger printmade_new_account after insert on auth.users
  for each row execute function private.new_account();
insert into public.accounts (user_id) select id from auth.users on conflict do nothing;

-- Logged in, not suspended, current terms accepted.
create function public.can_save() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select not a.suspended and private.terms_accepted(a.user_id)
    from public.accounts a where a.user_id = auth.uid()), false);
$$;

create function public.account_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('suspended', a.suspended, 'terms_accepted', private.terms_accepted(a.user_id))
  from public.accounts a where a.user_id = auth.uid();
$$;

-- The client sends the versions it showed, so a cached page cannot accept documents
-- the person has not seen.
create function public.accept_current_terms(p_adult boolean, p_terms_version text, p_privacy_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare c private.current_legal;
begin
  if auth.uid() is null or not exists (select 1 from public.accounts where user_id = auth.uid()) then
    raise exception 'Sign in to accept the terms' using errcode = '42501';
  end if;
  select * into c from private.current_legal;
  if p_terms_version is distinct from c.terms_version or p_privacy_version is distinct from c.privacy_version then
    raise exception 'The terms have changed. Refresh the page and review the current documents before agreeing.';
  end if;
  if p_adult is distinct from true then raise exception 'Accounts are available to adults aged 18 and over only'; end if;
  insert into public.legal_acceptances (user_id, terms_version, privacy_version, adult_attested)
  values (auth.uid(), c.terms_version, c.privacy_version, true) on conflict do nothing;
end; $$;

-- Saved designs: one settings object per user and poster type (the poster's appId in
-- src/posters/registry.ts). New poster types need no migration.
create table public.poster_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  poster_id text not null check (poster_id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  config jsonb not null default '{}'::jsonb check (octet_length(config::text) <= 262144),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, poster_id)
);

create function private.poster_settings_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.user_id <> old.user_id or new.poster_id <> old.poster_id then
      raise exception 'Saved designs cannot be moved' using errcode = '42501';
    end if;
    new.updated_at = now();
  elsif (select count(*) from public.poster_settings where user_id = new.user_id) >= 200 then
    raise exception 'Too many saved poster types for this account' using errcode = '23514';
  end if;
  return new;
end; $$;
create trigger poster_settings_before_write before insert or update on public.poster_settings
  for each row execute function private.poster_settings_before_write();

alter table public.poster_settings enable row level security;
revoke all on public.poster_settings from anon;
create policy read_own_settings on public.poster_settings for select to authenticated
  using (user_id = auth.uid());
create policy insert_own_settings on public.poster_settings for insert to authenticated
  with check (user_id = auth.uid() and public.can_save());
create policy update_own_settings on public.poster_settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_save());
-- Deleting is always allowed, also when suspended or terms are outdated.
create policy delete_own_settings on public.poster_settings for delete to authenticated
  using (user_id = auth.uid());

-- GDPR access/portability: everything stored about the caller. Works regardless of
-- suspension or terms acceptance.
create function public.export_own_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid = auth.uid(); result jsonb;
begin
  if actor is null then raise exception 'Sign in to export your data' using errcode = '42501'; end if;
  select jsonb_build_object(
    'exported_at', now(),
    'account', jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at),
    'profile', (select to_jsonb(a) from public.accounts a where a.user_id = actor),
    'legal_acceptances', coalesce((select jsonb_agg(to_jsonb(l) order by l.accepted_at) from public.legal_acceptances l where l.user_id = actor), '[]'::jsonb),
    'poster_settings', coalesce((select jsonb_agg(to_jsonb(p) order by p.poster_id) from public.poster_settings p where p.user_id = actor), '[]'::jsonb)
  ) into result from auth.users u where u.id = actor;
  if result is null then raise exception 'Account unavailable' using errcode = '42501'; end if;
  return result;
end; $$;

-- GDPR erasure. Requires a password login within the last five minutes (the signed
-- `amr` claim, not the token's iat, which changes on refresh): the client asks for
-- the password again right before calling this.
create function public.delete_own_account(p_confirmation text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from auth.users where id = auth.uid()) then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'DELETE' then raise exception 'Type DELETE to confirm'; end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]'::jsonb)) m
    where m->>'method' = 'password' and (m->>'timestamp') ~ '^[0-9]{1,12}$'
      and (m->>'timestamp')::bigint between extract(epoch from now())::bigint - 300 and extract(epoch from now())::bigint + 30
  ) then
    raise exception 'Enter your password again before deleting your account' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();  -- cascades to every table above
end; $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.can_save(), public.account_access(), public.accept_current_terms(boolean, text, text),
  public.export_own_data(), public.delete_own_account(text) from public, anon;
grant execute on function public.can_save(), public.account_access(), public.accept_current_terms(boolean, text, text),
  public.export_own_data(), public.delete_own_account(text) to authenticated;

commit;
