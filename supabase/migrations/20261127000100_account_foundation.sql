begin;

create schema tuvenaa_private;
revoke all on schema tuvenaa_private from public, anon, authenticated;

create type public.application_role as enum ('customer', 'administrator');
create type public.membership_status as enum ('free', 'premium');

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 100 and full_name !~ '[[:cntrl:]]'),
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.account_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.application_role not null default 'customer',
  membership public.membership_status not null default 'free',
  tune_points integer not null default 0 check (tune_points >= 0),
  completed_activities integer not null default 0 check (completed_activities >= 0)
);

create table public.terms_acceptances (
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, terms_version, privacy_version)
);

alter table public.profiles enable row level security;
alter table public.account_access enable row level security;
alter table public.terms_acceptances enable row level security;

revoke all on public.profiles, public.account_access, public.terms_acceptances
  from public, anon, authenticated;
grant select on public.profiles, public.account_access, public.terms_acceptances to authenticated;
grant update (full_name, username, phone) on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Edit own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Read own account access" on public.account_access
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own acceptance records" on public.terms_acceptances
  for select to authenticated using ((select auth.uid()) = user_id);

create function tuvenaa_private.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_profile_updated_at before update on public.profiles
for each row execute function tuvenaa_private.set_profile_updated_at();

create function tuvenaa_private.create_customer_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data -> 'terms_accepted' is distinct from 'true'::jsonb
     or new.raw_user_meta_data ->> 'terms_version' is distinct from '2026-11-27'
     or new.raw_user_meta_data ->> 'privacy_version' is distinct from '2026-11-27' then
    raise exception 'Current terms and privacy acceptance are required' using errcode = '22023';
  end if;

  insert into public.profiles (user_id, full_name, username, phone)
  values (
    new.id,
    btrim(new.raw_user_meta_data ->> 'full_name'),
    lower(btrim(new.raw_user_meta_data ->> 'username')),
    new.raw_user_meta_data ->> 'phone'
  );

  -- Defaults are assigned by the database, independently of signup metadata.
  insert into public.account_access (user_id) values (new.id);
  insert into public.terms_acceptances (user_id, terms_version, privacy_version)
  values (new.id, '2026-11-27', '2026-11-27');
  return new;
end;
$$;

revoke execute on function tuvenaa_private.set_profile_updated_at() from public, anon, authenticated;
revoke execute on function tuvenaa_private.create_customer_account() from public, anon, authenticated;

create trigger create_tuvenaa_customer after insert on auth.users
for each row execute function tuvenaa_private.create_customer_account();

commit;
