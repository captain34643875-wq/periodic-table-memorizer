-- Periodic Learn: server-verified answer events and idempotent XP awards
-- Apply this migration after 20261129091500_create_learning_schema.sql.
-- The browser never supplies XP or a correctness flag; this function derives both.

create or replace function public.prevent_client_xp_mutation()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if auth.uid() is not null
     and coalesce(new.xp_earned, 0) <> 0
     and current_setting('app.learning_rpc', true) is distinct from 'trusted' then
    raise exception 'XP is managed by a trusted server-side operation';
  end if;
  return new;
end;
$$;

create table if not exists public.element_catalog (
  atomic_number integer primary key check (atomic_number between 1 and 118),
  symbol text not null unique,
  name_ko text not null,
  name_en text not null
);

insert into public.element_catalog (atomic_number, symbol, name_ko, name_en)
values
  (1, 'H', '수소', 'Hydrogen'),
  (2, 'He', '헬륨', 'Helium'),
  (3, 'Li', '리튬', 'Lithium'),
  (4, 'Be', '베릴륨', 'Beryllium'),
  (5, 'B', '붕소', 'Boron'),
  (6, 'C', '탄소', 'Carbon'),
  (7, 'N', '질소', 'Nitrogen'),
  (8, 'O', '산소', 'Oxygen'),
  (9, 'F', '플루오린', 'Fluorine'),
  (10, 'Ne', '네온', 'Neon'),
  (11, 'Na', '나트륨', 'Sodium'),
  (12, 'Mg', '마그네슘', 'Magnesium'),
  (13, 'Al', '알루미늄', 'Aluminum'),
  (14, 'Si', '규소', 'Silicon'),
  (15, 'P', '인', 'Phosphorus'),
  (16, 'S', '황', 'Sulfur'),
  (17, 'Cl', '염소', 'Chlorine'),
  (18, 'Ar', '아르곤', 'Argon'),
  (19, 'K', '칼륨', 'Potassium'),
  (20, 'Ca', '칼슘', 'Calcium'),
  (21, 'Sc', '스칸듐', 'Scandium'),
  (22, 'Ti', '타이타늄', 'Titanium'),
  (23, 'V', '바나듐', 'Vanadium'),
  (24, 'Cr', '크로뮴', 'Chromium'),
  (25, 'Mn', '망가니즈', 'Manganese'),
  (26, 'Fe', '철', 'Iron'),
  (27, 'Co', '코발트', 'Cobalt'),
  (28, 'Ni', '니켈', 'Nickel'),
  (29, 'Cu', '구리', 'Copper'),
  (30, 'Zn', '아연', 'Zinc'),
  (31, 'Ga', '갈륨', 'Gallium'),
  (32, 'Ge', '저마늄', 'Germanium'),
  (33, 'As', '비소', 'Arsenic'),
  (34, 'Se', '셀레늄', 'Selenium'),
  (35, 'Br', '브로민', 'Bromine'),
  (36, 'Kr', '크립톤', 'Krypton'),
  (37, 'Rb', '루비듐', 'Rubidium'),
  (38, 'Sr', '스트론튬', 'Strontium'),
  (39, 'Y', '이트륨', 'Yttrium'),
  (40, 'Zr', '지르코늄', 'Zirconium'),
  (41, 'Nb', '나이오븀', 'Niobium'),
  (42, 'Mo', '몰리브데넘', 'Molybdenum'),
  (43, 'Tc', '테크네튬', 'Technetium'),
  (44, 'Ru', '루테늄', 'Ruthenium'),
  (45, 'Rh', '로듐', 'Rhodium'),
  (46, 'Pd', '팔라듐', 'Palladium'),
  (47, 'Ag', '은', 'Silver'),
  (48, 'Cd', '카드뮴', 'Cadmium'),
  (49, 'In', '인듐', 'Indium'),
  (50, 'Sn', '주석', 'Tin'),
  (51, 'Sb', '안티모니', 'Antimony'),
  (52, 'Te', '텔루륨', 'Tellurium'),
  (53, 'I', '아이오딘', 'Iodine'),
  (54, 'Xe', '제논', 'Xenon'),
  (55, 'Cs', '세슘', 'Cesium'),
  (56, 'Ba', '바륨', 'Barium'),
  (57, 'La', '란타넘', 'Lanthanum'),
  (58, 'Ce', '세륨', 'Cerium'),
  (59, 'Pr', '프라세오디뮴', 'Praseodymium'),
  (60, 'Nd', '네오디뮴', 'Neodymium'),
  (61, 'Pm', '프로메튬', 'Promethium'),
  (62, 'Sm', '사마륨', 'Samarium'),
  (63, 'Eu', '유로퓸', 'Europium'),
  (64, 'Gd', '가돌리늄', 'Gadolinium'),
  (65, 'Tb', '터븀', 'Terbium'),
  (66, 'Dy', '디스프로슘', 'Dysprosium'),
  (67, 'Ho', '홀뮴', 'Holmium'),
  (68, 'Er', '어븀', 'Erbium'),
  (69, 'Tm', '툴륨', 'Thulium'),
  (70, 'Yb', '이터븀', 'Ytterbium'),
  (71, 'Lu', '루테튬', 'Lutetium'),
  (72, 'Hf', '하프늄', 'Hafnium'),
  (73, 'Ta', '탄탈럼', 'Tantalum'),
  (74, 'W', '텅스텐', 'Tungsten'),
  (75, 'Re', '레늄', 'Rhenium'),
  (76, 'Os', '오스뮴', 'Osmium'),
  (77, 'Ir', '이리듐', 'Iridium'),
  (78, 'Pt', '백금', 'Platinum'),
  (79, 'Au', '금', 'Gold'),
  (80, 'Hg', '수은', 'Mercury'),
  (81, 'Tl', '탈륨', 'Thallium'),
  (82, 'Pb', '납', 'Lead'),
  (83, 'Bi', '비스무트', 'Bismuth'),
  (84, 'Po', '폴로늄', 'Polonium'),
  (85, 'At', '아스타틴', 'Astatine'),
  (86, 'Rn', '라돈', 'Radon'),
  (87, 'Fr', '프랑슘', 'Francium'),
  (88, 'Ra', '라듐', 'Radium'),
  (89, 'Ac', '악티늄', 'Actinium'),
  (90, 'Th', '토륨', 'Thorium'),
  (91, 'Pa', '프로트악티늄', 'Protactinium'),
  (92, 'U', '우라늄', 'Uranium'),
  (93, 'Np', '넵투늄', 'Neptunium'),
  (94, 'Pu', '플루토늄', 'Plutonium'),
  (95, 'Am', '아메리슘', 'Americium'),
  (96, 'Cm', '퀴륨', 'Curium'),
  (97, 'Bk', '버클륨', 'Berkelium'),
  (98, 'Cf', '캘리포늄', 'Californium'),
  (99, 'Es', '아인슈타이늄', 'Einsteinium'),
  (100, 'Fm', '페르뮴', 'Fermium'),
  (101, 'Md', '멘델레븀', 'Mendelevium'),
  (102, 'No', '노벨륨', 'Nobelium'),
  (103, 'Lr', '로렌슘', 'Lawrencium'),
  (104, 'Rf', '러더포듐', 'Rutherfordium'),
  (105, 'Db', '더브늄', 'Dubnium'),
  (106, 'Sg', '시보귬', 'Seaborgium'),
  (107, 'Bh', '보륨', 'Bohrium'),
  (108, 'Hs', '하슘', 'Hassium'),
  (109, 'Mt', '마이트너륨', 'Meitnerium'),
  (110, 'Ds', '다름슈타튬', 'Darmstadtium'),
  (111, 'Rg', '뢴트게늄', 'Roentgenium'),
  (112, 'Cn', '코페르니슘', 'Copernicium'),
  (113, 'Nh', '니호늄', 'Nihonium'),
  (114, 'Fl', '플레로븀', 'Flerovium'),
  (115, 'Mc', '모스코븀', 'Moscovium'),
  (116, 'Lv', '리버모륨', 'Livermorium'),
  (117, 'Ts', '테네신', 'Tennessine'),
  (118, 'Og', '오가네손', 'Oganesson')
on conflict (atomic_number) do update set
  symbol = excluded.symbol,
  name_ko = excluded.name_ko,
  name_en = excluded.name_en;

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_id uuid not null,
  element_atomic_number integer not null references public.element_catalog (atomic_number),
  question_kind text not null check (question_kind in ('symbolToName', 'nameToSymbol', 'numberToName')),
  submitted_answer text not null,
  is_correct boolean not null,
  mode text not null check (mode in ('learn', 'test')),
  created_at timestamptz not null default now(),
  unique (user_id, event_id)
);

create index if not exists quiz_answers_user_created_idx
  on public.quiz_answers (user_id, created_at desc);

alter table public.quiz_answers enable row level security;
create policy quiz_answers_select_own
  on public.quiz_answers for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id);
revoke all on table public.element_catalog from anon, authenticated;
grant select on table public.quiz_answers to authenticated;
revoke insert, update, delete on table public.quiz_answers from anon, authenticated;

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
  activity_date date := timezone('Asia/Seoul', now())::date;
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
    current_user_id, activity_date, 1, case when answer_is_correct then 1 else 0 end, awarded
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

create or replace function public.set_element_learned(p_element_atomic_number integer, p_learned boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_element_atomic_number not between 1 and 118 then
    raise exception 'Invalid element';
  end if;

  insert into public.user_progress (user_id, element_atomic_number, status)
  values (current_user_id, p_element_atomic_number, case when p_learned then 'mastered' else 'learning' end)
  on conflict (user_id, element_atomic_number) do update
    set status = case when p_learned then 'mastered' else 'learning' end;
end;
$$;

revoke all on function public.set_element_learned(integer, boolean) from public, anon;
grant execute on function public.set_element_learned(integer, boolean) to authenticated;
