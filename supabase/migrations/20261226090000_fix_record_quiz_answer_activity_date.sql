-- Fix "column reference activity_date is ambiguous" (SQLSTATE 42702) in
-- public.record_quiz_answer. The PL/pgSQL variable activity_date had the same
-- name as the daily_activity.activity_date column, so the INSERT failed at
-- runtime. Only the variable is renamed to v_activity_date; logic, signature,
-- return type, and execute grants are unchanged.
--
-- Apply this migration after 20261225150000_fix_study_sessions_insert_and_leaderboard.sql.

create or replace function public.record_quiz_answer(
  p_event_id uuid,
  p_element_atomic_number integer,
  p_question_kind text,
  p_submitted_answer text,
  p_mode text,
  p_activity_date date,
  p_session_id uuid default null
)
returns table (is_correct boolean, xp_awarded integer)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_user_id uuid := auth.uid();
  expected_symbol text;
  expected_name_ko text;
  expected_name_en text;
  normalized_answer text := regexp_replace(lower(trim(coalesce(p_submitted_answer, ''))), '\s+', '', 'g');
  answer_is_correct boolean;
  inserted boolean := false;
  awarded integer := 0;
  v_activity_date date := timezone('Asia/Seoul', now())::date;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_event_id is null or p_element_atomic_number not between 1 and 118 then
    raise exception 'Invalid quiz event';
  end if;
  if p_question_kind not in ('symbolToName', 'nameToSymbol', 'numberToName') then
    raise exception 'Invalid question type';
  end if;
  if p_mode not in ('learn', 'test') then
    raise exception 'Invalid quiz mode';
  end if;

  select symbol, name_ko, name_en
    into expected_symbol, expected_name_ko, expected_name_en
    from public.element_catalog
   where atomic_number = p_element_atomic_number;

  if expected_symbol is null then
    raise exception 'Unknown element';
  end if;

  answer_is_correct := case p_question_kind
    when 'nameToSymbol' then normalized_answer = lower(expected_symbol)
    else normalized_answer in (
      regexp_replace(lower(expected_name_ko), '\s+', '', 'g'),
      regexp_replace(lower(expected_name_en), '\s+', '', 'g')
    )
  end;

  insert into public.quiz_answers (
    user_id, event_id, element_atomic_number, question_kind,
    submitted_answer, is_correct, mode
  ) values (
    current_user_id, p_event_id, p_element_atomic_number, p_question_kind,
    left(coalesce(p_submitted_answer, ''), 200), answer_is_correct, p_mode
  ) on conflict (user_id, event_id) do nothing;

  inserted := found;
  if not inserted then
    select qa.is_correct into answer_is_correct
      from public.quiz_answers qa
     where qa.user_id = current_user_id and qa.event_id = p_event_id;
    return query select answer_is_correct, 0;
    return;
  end if;

  awarded := case when answer_is_correct then case when p_mode = 'test' then 15 else 10 end else 0 end;
  perform set_config('app.learning_rpc', 'trusted', true);
  if p_session_id is not null then
    insert into public.study_sessions (id, user_id, mode)
    values (p_session_id, current_user_id, p_mode)
    on conflict (id) do nothing;
  end if;

  insert into public.user_progress (
    user_id, element_atomic_number, status, correct_count, incorrect_count
  ) values (
    current_user_id, p_element_atomic_number,
    case when answer_is_correct then 'mastered' else 'review' end,
    case when answer_is_correct then 1 else 0 end,
    case when answer_is_correct then 0 else 1 end
  ) on conflict (user_id, element_atomic_number) do update set
    status = case when answer_is_correct then 'mastered' else 'review' end,
    correct_count = public.user_progress.correct_count + case when answer_is_correct then 1 else 0 end,
    incorrect_count = public.user_progress.incorrect_count + case when answer_is_correct then 0 else 1 end;

  insert into public.daily_activity (
    user_id, activity_date, questions_answered, correct_answers, xp_earned
  ) values (
    current_user_id, v_activity_date, 1, case when answer_is_correct then 1 else 0 end, awarded
  ) on conflict (user_id, activity_date) do update set
    questions_answered = public.daily_activity.questions_answered + 1,
    correct_answers = public.daily_activity.correct_answers + case when answer_is_correct then 1 else 0 end,
    xp_earned = public.daily_activity.xp_earned + awarded;

  if p_session_id is not null then
    update public.study_sessions
       set question_count = question_count + 1,
           correct_count = correct_count + case when answer_is_correct then 1 else 0 end,
           xp_earned = xp_earned + awarded
     where id = p_session_id and user_id = current_user_id;
  end if;

  if awarded > 0 then
    insert into public.xp_transactions (user_id, amount, reason, session_id)
    values (current_user_id, awarded, case when p_mode = 'test' then 'quiz_test_correct' else 'quiz_learn_correct' end, p_session_id);
  end if;

  return query select answer_is_correct, awarded;
end;
$$;

revoke all on function public.record_quiz_answer(uuid, integer, text, text, text, date, uuid) from public, anon;
grant execute on function public.record_quiz_answer(uuid, integer, text, text, text, date, uuid) to authenticated;
