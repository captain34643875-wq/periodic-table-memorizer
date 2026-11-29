-- Periodic Learn: initial learning data schema
--
-- This migration creates the minimum authenticated-user data model.
-- It intentionally does not create sign-in providers, leaderboard views, or
-- client-callable XP-awarding functions.
--
-- Local date rule:
--   The client must calculate activity_date using Asia/Seoul before writing
--   daily_activity. A DATE column stores the user's Korean calendar date and
--   avoids UTC midnight boundary bugs.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null unique check (length(trim(nickname)) between 1 and 50),
  avatar_url text,
  public_leaderboard boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  element_atomic_number integer not null check (element_atomic_number between 1 and 118),
  status text not null default 'new' check (status in ('new', 'learning', 'mastered', 'review')),
  correct_count integer not null default 0 check (correct_count >= 0),
  incorrect_count integer not null default 0 check (incorrect_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, element_atomic_number)
);

create table if not exists public.daily_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_date date not null,
  study_minutes integer not null default 0 check (study_minutes >= 0),
  questions_answered integer not null default 0 check (questions_answered >= 0),
  correct_answers integer not null default 0 check (correct_answers >= 0 and correct_answers <= questions_answered),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  primary key (user_id, activity_date)
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (length(trim(mode)) > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  question_count integer not null default 0 check (question_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0 and correct_count <= question_count),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  check (completed_at is null or completed_at >= started_at)
);

create table if not exists public.xp_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount > 0),
  reason text not null check (length(trim(reason)) > 0),
  session_id uuid references public.study_sessions (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Private user profile metadata; auth.users email and other sensitive fields are never exposed here.';
comment on table public.user_progress is 'Per-user progress for the 118 periodic-table elements.';
comment on table public.daily_activity is 'Per-user activity totals keyed by the user''s Asia/Seoul calendar date.';
comment on table public.study_sessions is 'Per-user study session summary. XP fields are server-managed.';
comment on table public.xp_transactions is 'Append-only XP ledger. Awards must be created by a trusted server-side operation.';
comment on column public.daily_activity.activity_date is 'Calendar date calculated in Asia/Seoul by the trusted write path.';

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger user_progress_set_updated_at
before update on public.user_progress
for each row execute function public.set_updated_at();

create or replace function public.prevent_client_xp_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  -- A signed-in browser request has auth.uid(); trusted server-side paths can
  -- use service_role and award XP after validating the session server-side.
  if auth.uid() is not null and coalesce(new.xp_earned, 0) <> 0 then
    raise exception 'XP is managed by a trusted server-side operation';
  end if;
  return new;
end;
$$;

create trigger daily_activity_protect_xp
before insert or update on public.daily_activity
for each row execute function public.prevent_client_xp_mutation();

create trigger study_sessions_protect_xp
before insert or update on public.study_sessions
for each row execute function public.prevent_client_xp_mutation();

-- Indexes support the user's own history queries and future weekly aggregation.
create index if not exists daily_activity_user_date_idx
  on public.daily_activity (user_id, activity_date desc);

create index if not exists study_sessions_user_started_idx
  on public.study_sessions (user_id, started_at desc);

create index if not exists xp_transactions_user_created_idx
  on public.xp_transactions (user_id, created_at desc);

create index if not exists xp_transactions_session_idx
  on public.xp_transactions (session_id);

-- RLS is enabled on every user-data table before client access is granted.
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.daily_activity enable row level security;
alter table public.study_sessions enable row level security;
alter table public.xp_transactions enable row level security;

-- Profiles are private by default. A future leaderboard must use a deliberate,
-- minimal public projection and must not expose auth.users data.
create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = id);

create policy profiles_insert_own
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = id);

create policy user_progress_select_own
  on public.user_progress for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy user_progress_insert_own
  on public.user_progress for insert
  to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy user_progress_update_own
  on public.user_progress for update
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy daily_activity_select_own
  on public.daily_activity for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy daily_activity_insert_own
  on public.daily_activity for insert
  to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy daily_activity_update_own
  on public.daily_activity for update
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy study_sessions_select_own
  on public.study_sessions for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy study_sessions_insert_own
  on public.study_sessions for insert
  to authenticated
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy study_sessions_update_own
  on public.study_sessions for update
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

-- XP ledger reads are private. There are deliberately no client INSERT,
-- UPDATE, or DELETE policies: XP must be awarded by a trusted server path.
create policy xp_transactions_select_own
  on public.xp_transactions for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);

-- Make the intended client boundary explicit. Revoke table-level write
-- privileges first; a column-level revoke cannot override a table-level grant.
revoke insert, update, delete on table public.xp_transactions from anon, authenticated;
revoke insert, update on table public.daily_activity, public.study_sessions from anon, authenticated;

-- Grants are limited to the operations covered by the policies above.
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update on table public.user_progress to authenticated;
grant select on table public.daily_activity to authenticated;
grant insert (user_id, activity_date, study_minutes, questions_answered, correct_answers)
  on table public.daily_activity to authenticated;
grant update (study_minutes, questions_answered, correct_answers)
  on table public.daily_activity to authenticated;
grant select on table public.study_sessions to authenticated;
grant insert (user_id, mode, started_at, completed_at, question_count, correct_count)
  on table public.study_sessions to authenticated;
grant update (mode, completed_at, question_count, correct_count)
  on table public.study_sessions to authenticated;
grant select on table public.xp_transactions to authenticated;

-- Trusted server-side code (for example, an Edge Function) may validate and
-- write XP. This role is never used by the browser client.
grant select, insert, update, delete on table public.profiles,
  public.user_progress, public.daily_activity, public.study_sessions,
  public.xp_transactions to service_role;

-- Anonymous clients cannot access authenticated user data.
revoke all on table public.profiles, public.user_progress, public.daily_activity,
  public.study_sessions, public.xp_transactions from anon;
