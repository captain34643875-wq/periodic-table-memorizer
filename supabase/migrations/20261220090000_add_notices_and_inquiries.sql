-- Notices board (read by everyone, written by the owner account) and
-- inquiry inbox (anyone can send, only the owner account can read).

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notices_order_idx on public.notices (pinned desc, created_at desc);

alter table public.notices enable row level security;

create or replace function public.is_memorium_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'captain34643875@gmail.com';
$$;

revoke all on function public.is_memorium_admin() from public;
grant execute on function public.is_memorium_admin() to anon, authenticated;

grant select on public.notices to anon, authenticated;
grant insert, update, delete on public.notices to authenticated;

revoke insert, update, delete on public.notices from authenticated;
grant insert, update, delete on public.notices to authenticated;

-- NOTE: GRANT only governs role-level access; RLS policies below must remain the sole gate for writes.
-- Keep GRANT scoped to authenticated and rely on notices_admin_insert/update/delete policies
-- (public.is_memorium_admin()) to enforce actual write permission.

drop policy if exists notices_select_all on public.notices;
create policy notices_select_all
  on public.notices for select
  to anon, authenticated
  using (true);

drop policy if exists notices_admin_insert on public.notices;
create policy notices_admin_insert
  on public.notices for insert
  to authenticated
  with check (public.is_memorium_admin());

drop policy if exists notices_admin_update on public.notices;
create policy notices_admin_update
  on public.notices for update
  to authenticated
  using (public.is_memorium_admin())
  with check (public.is_memorium_admin());

drop policy if exists notices_admin_delete on public.notices;
create policy notices_admin_delete
  on public.notices for delete
  to authenticated
  using (public.is_memorium_admin());

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bug', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 5 and 3000),
  contact_email text,
  account_email text,
  app_version text,
  client text,
  created_at timestamptz not null default now()
);

create index if not exists inquiries_created_idx on public.inquiries (created_at desc);

alter table public.inquiries enable row level security;

grant insert on public.inquiries to anon, authenticated;
grant select on public.inquiries to authenticated;

drop policy if exists inquiries_insert_any on public.inquiries;
create policy inquiries_insert_any
  on public.inquiries for insert
  to anon, authenticated
  with check (true);

drop policy if exists inquiries_admin_select on public.inquiries;
create policy inquiries_admin_select
  on public.inquiries for select
  to authenticated
  using (public.is_memorium_admin());
