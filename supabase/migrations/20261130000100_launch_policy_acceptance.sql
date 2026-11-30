begin;

-- A missing optional phone is null. The existing format constraint still validates supplied numbers.
alter table public.profiles alter column phone drop not null;

create or replace function tuvenaa_private.create_customer_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data -> 'terms_accepted' is distinct from 'true'::jsonb
     or new.raw_user_meta_data -> 'adult_confirmed' is distinct from 'true'::jsonb
     or new.raw_user_meta_data ->> 'terms_version' is distinct from '1.0'
     or new.raw_user_meta_data ->> 'privacy_version' is distinct from '1.0' then
    raise exception 'Current terms and adult eligibility confirmation are required' using errcode = '22023';
  end if;

  insert into public.profiles (user_id, full_name, username, phone)
  values (
    new.id,
    btrim(new.raw_user_meta_data ->> 'full_name'),
    lower(btrim(new.raw_user_meta_data ->> 'username')),
    nullif(btrim(new.raw_user_meta_data ->> 'phone'), '')
  );

  insert into public.account_access (user_id) values (new.id);
  insert into public.terms_acceptances (user_id, terms_version, privacy_version)
  values (new.id, '1.0', '1.0');
  return new;
end;
$$;

commit;
