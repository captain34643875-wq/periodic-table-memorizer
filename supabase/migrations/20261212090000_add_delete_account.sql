-- Lets a signed-in user delete their own account and every row of learning data.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'delete_account: not authenticated';
  end if;

  delete from public.quiz_answers where user_id = v_user_id;
  delete from public.xp_transactions where user_id = v_user_id;
  delete from public.study_sessions where user_id = v_user_id;
  delete from public.daily_activity where user_id = v_user_id;
  delete from public.user_progress where user_id = v_user_id;
  delete from public.profiles where id = v_user_id;
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.delete_account() from public;
grant execute on function public.delete_account() to authenticated;
