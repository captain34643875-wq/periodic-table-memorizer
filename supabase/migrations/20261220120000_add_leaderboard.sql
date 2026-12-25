-- Public leaderboard: a small, deliberate projection of learning progress.
-- Only profiles with public_leaderboard = true are ranked. Emails and user ids
-- are never returned; only rank, nickname, total XP, period XP and the learned
-- element count. Apply this migration after 20261220090000_add_notices_and_inquiries.sql.

create or replace function public.get_leaderboard(
  p_period text default 'all',
  p_limit integer default 50
)
returns table (
  rank bigint,
  nickname text,
  xp bigint,
  score bigint,
  learned integer,
  is_me boolean
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with bounds as (
    select case
      when p_period = 'week'
        then date_trunc('week', timezone('Asia/Seoul', now()))::date
      else null::date
    end as week_start
  ),
  xp_totals as (
    select
      xt.user_id,
      sum(xt.amount)::bigint as xp,
      sum(case
        when b.week_start is null
          or (xt.created_at at time zone 'Asia/Seoul')::date >= b.week_start
        then xt.amount else 0 end)::bigint as score
    from public.xp_transactions xt
    cross join bounds b
    group by xt.user_id
  ),
  learned_totals as (
    select up.user_id, count(*)::integer as learned
      from public.user_progress up
     where up.status = 'mastered'
     group by up.user_id
  ),
  visible as (
    select
      p.id as user_id,
      p.nickname,
      coalesce(x.xp, 0)::bigint as xp,
      coalesce(x.score, 0)::bigint as score,
      coalesce(l.learned, 0)::integer as learned,
      (p.id = auth.uid()) as is_me
    from public.profiles p
    left join xp_totals x on x.user_id = p.id
    left join learned_totals l on l.user_id = p.id
    where (p.public_leaderboard or p.id = auth.uid())
      and (coalesce(x.score, 0) > 0 or coalesce(l.learned, 0) > 0 or p.id = auth.uid())
  ),
  ranked as (
    select
      row_number() over (order by v.score desc, v.xp desc, v.learned desc, v.nickname asc) as rank,
      v.nickname,
      v.xp,
      v.score,
      v.learned,
      v.is_me
    from visible v
  )
  select r.rank, r.nickname, r.xp, r.score, r.learned, r.is_me
    from ranked r
   where r.rank <= greatest(1, least(coalesce(p_limit, 50), 100))
      or r.is_me
   order by r.rank;
$$;

revoke all on function public.get_leaderboard(text, integer) from public, anon;
grant execute on function public.get_leaderboard(text, integer) to authenticated;
