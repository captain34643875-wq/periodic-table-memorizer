-- More tools for the owner (admin) account:
--   1. List every member with XP and learned count (admin_list_members RPC).
--   2. Show or hide a member on the public leaderboard (profiles admin update).
--   3. Delete inquiries from the admin inbox (inquiries admin delete).
--
-- Apply after 20261226090000_fix_record_quiz_answer_activity_date.sql.

create or replace function public.admin_list_members()
returns table (
  id uuid,
  nickname text,
  avatar_url text,
  public_leaderboard boolean,
  created_at timestamptz,
  xp bigint,
  learned bigint
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if not public.is_memorium_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;

  return query
    select
      p.id,
      p.nickname,
      p.avatar_url,
      p.public_leaderboard,
      p.created_at,
      coalesce((
        select sum(xt.amount)
          from public.xp_transactions xt
         where xt.user_id = p.id
      ), 0)::bigint as xp,
      coalesce((
        select count(*)
          from public.user_progress up
         where up.user_id = p.id
           and up.status = 'mastered'
      ), 0)::bigint as learned
    from public.profiles p
    order by p.created_at desc;
end;
$$;

revoke all on function public.admin_list_members() from public, anon;
grant execute on function public.admin_list_members() to authenticated;

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update
  on public.profiles for update
  to authenticated
  using (public.is_memorium_admin())
  with check (public.is_memorium_admin());

drop policy if exists inquiries_admin_delete on public.inquiries;
create policy inquiries_admin_delete
  on public.inquiries for delete
  to authenticated
  using (public.is_memorium_admin());

grant delete on public.inquiries to authenticated;
