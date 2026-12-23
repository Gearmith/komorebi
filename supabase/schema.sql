-- Tables of Komorebi. Run it in the SQL editor of the Supabase project; running
-- it again changes nothing.
-- Only the server reads and writes them, with the secret key: row level
-- security is on with no policies, so every other key gets nothing.

-- The library: one owner, one row.
create table if not exists public.library (
  id text primary key default 'owner' check (id = 'owner'),
  state jsonb not null,
  -- Grows by one with each write, so a device never overwrites what it has not seen.
  revision bigint not null,
  updated_at timestamptz not null default now()
);

-- Changes when the row is made again from nothing, so a device does not take what
-- an emptied copy lacks for something removed.
alter table public.library add column if not exists epoch uuid not null default gen_random_uuid();

-- Devices that asked for notices.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Newest chapter already announced, by manga.
create table if not exists public.series_checks (
  manga_key text primary key,
  latest_id text not null,
  checked_at timestamptz not null
);

alter table public.library enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.series_checks enable row level security;

revoke all on public.library, public.push_subscriptions, public.series_checks from anon, authenticated;
grant select, insert, update, delete on public.library, public.push_subscriptions, public.series_checks to service_role;
