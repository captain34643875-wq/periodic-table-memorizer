-- Let signed-in users see the inquiries they sent. The owner account can still
-- read every inquiry through the admin policy from 20261220090000.

alter table public.inquiries
  add column if not exists user_id uuid references auth.users(id) on delete set null default auth.uid();

create index if not exists inquiries_user_created_idx on public.inquiries (user_id, created_at desc);

-- Attach earlier inquiries to the account that used the same email.
update public.inquiries i
   set user_id = u.id
  from auth.users u
 where i.user_id is null
   and i.account_email is not null
   and lower(u.email) = lower(i.account_email);

drop policy if exists inquiries_user_select on public.inquiries;
create policy inquiries_user_select
  on public.inquiries for select
  to authenticated
  using (user_id = auth.uid());
