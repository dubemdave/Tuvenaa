-- Run only on the designated production project while provider signup is closed.
-- This creates an empty, deny-by-default hook. Enrollment and removal are separate steps.
begin;

create schema tuvenaa_prelaunch;
revoke all on schema tuvenaa_prelaunch from public, anon, authenticated;

create table tuvenaa_prelaunch.signup_window (
  email text primary key check (email = lower(btrim(email)) and position('@' in email) > 1),
  expires_at timestamptz not null
);
alter table tuvenaa_prelaunch.signup_window enable row level security;
revoke all on tuvenaa_prelaunch.signup_window from public, anon, authenticated;
grant usage on schema tuvenaa_prelaunch to supabase_auth_admin;
grant select on tuvenaa_prelaunch.signup_window to supabase_auth_admin;
create policy "Auth hook reads prelaunch signup windows"
  on tuvenaa_prelaunch.signup_window for select to supabase_auth_admin using (true);

create function tuvenaa_prelaunch.before_user_created(event jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when exists (
      select 1 from tuvenaa_prelaunch.signup_window
      where email = lower(btrim(event #>> '{user,email}'))
        and expires_at > now()
        and expires_at <= now() + interval '24 hours'
    ) then '{}'::jsonb
    else '{"error":{"http_code":403,"message":"Registration is currently closed."}}'::jsonb
  end;
$$;

revoke all on function tuvenaa_prelaunch.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function tuvenaa_prelaunch.before_user_created(jsonb) to supabase_auth_admin;

commit;
