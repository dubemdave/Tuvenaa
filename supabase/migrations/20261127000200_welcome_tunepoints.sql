begin;

create table public.tune_point_events (
  user_id uuid not null references public.account_access (user_id) on delete cascade,
  event_key text not null,
  points integer not null check (points <> 0),
  created_at timestamptz not null default now(),
  primary key (user_id, event_key)
);

alter table public.tune_point_events enable row level security;
revoke all on public.tune_point_events from public, anon, authenticated;
grant select on public.tune_point_events to authenticated;

create policy "Read own TunePoint events" on public.tune_point_events
  for select to authenticated using ((select auth.uid()) = user_id);

create function tuvenaa_private.award_welcome_tunepoints()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with award as (
    insert into public.tune_point_events (user_id, event_key, points)
    select user_id, 'welcome', 20
    from public.account_access
    where user_id = new.id and role = 'customer'
    on conflict (user_id, event_key) do nothing
    returning user_id, points
  )
  update public.account_access as account
  set tune_points = account.tune_points + award.points
  from award
  where account.user_id = award.user_id;
  return new;
end;
$$;

revoke execute on function tuvenaa_private.award_welcome_tunepoints() from public, anon, authenticated;

-- PostgreSQL runs same-event triggers alphabetically, so account creation runs first.
create trigger reward_tuvenaa_customer after insert on auth.users
for each row execute function tuvenaa_private.award_welcome_tunepoints();

commit;
