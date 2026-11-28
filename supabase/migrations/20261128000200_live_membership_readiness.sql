begin;

-- Database owner controls these switches. Keep both false on fresh installs.
create table tuvenaa_private.payment_live_environment (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  accept_new boolean not null default false,
  check (enabled or not accept_new)
);
insert into tuvenaa_private.payment_live_environment default values;
alter table tuvenaa_private.payment_live_environment enable row level security;
revoke all on tuvenaa_private.payment_live_environment from public, anon, authenticated, service_role;

-- A development project with any historical test payment cannot process live payments.
create function tuvenaa_private.payment_live_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from tuvenaa_private.payment_live_environment where enabled)
    and not exists (select from tuvenaa_private.payment_test_environment where enabled)
    and not exists (select from public.membership_test_payments)
    and not exists (select from tuvenaa_private.test_premium_entitlements);
$$;

-- An enabled live environment cannot reserve new test payments or confer test access.
create or replace function tuvenaa_private.payment_test_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from tuvenaa_private.payment_test_environment where enabled)
    and not exists (select from tuvenaa_private.payment_live_environment where enabled);
$$;

create function public.live_membership_checkout_open()
returns boolean language sql stable security definer set search_path = ''
as $$
  select tuvenaa_private.payment_live_ready()
    and exists (select from tuvenaa_private.payment_live_environment where accept_new);
$$;

-- Prevent any demo activity from being written into an armed live payment database.
create function tuvenaa_private.block_live_demo()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_demo and exists (select from tuvenaa_private.payment_live_environment where enabled) then
    raise exception 'Demo activities are restricted to development' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger block_live_demo before insert or update of is_demo on public.activities
for each row execute function tuvenaa_private.block_live_demo();

create table public.membership_live_payments (
  reference text primary key check (reference ~ '^TVN-L-[a-f0-9]{32}$'),
  user_id uuid not null references public.account_access(user_id) on delete restrict,
  customer_email text not null,
  amount_kobo integer not null default 650000 check (amount_kobo = 650000),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending','successful','failed','cancelled','verification_pending')),
  checkout_url text check (checkout_url is null or checkout_url ~ '^https://checkout[.]paystack[.]com/[A-Za-z0-9_-]+$'),
  initializing_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  verified_at timestamptz,
  check ((status = 'successful') = (verified_at is not null)),
  unique (user_id, reference)
);
create unique index one_current_membership_live_payment on public.membership_live_payments(user_id)
  where status <> 'failed';
create index membership_live_payments_created on public.membership_live_payments(created_at desc, reference desc);

alter table public.membership_live_payments enable row level security;
revoke all on public.membership_live_payments from public, anon, authenticated, service_role;
grant select on public.membership_live_payments to authenticated, service_role;
create policy "Customers and administrators can read live payment records"
on public.membership_live_payments for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select from public.account_access where user_id = (select auth.uid()) and role = 'administrator'
  )
);

create function tuvenaa_private.guard_live_environment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.enabled and (exists (select from tuvenaa_private.payment_test_environment where enabled)
      or exists (select from public.membership_test_payments)
      or exists (select from tuvenaa_private.test_premium_entitlements)
      or exists (select from public.activities where is_demo)) then
    raise exception 'Live payments require a clean production database' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_live_environment before update on tuvenaa_private.payment_live_environment
for each row execute function tuvenaa_private.guard_live_environment();

create function tuvenaa_private.guard_test_environment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.enabled and exists (select from tuvenaa_private.payment_live_environment where enabled) then
    raise exception 'Test payments cannot be enabled in the live environment' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger guard_test_environment before update on tuvenaa_private.payment_test_environment
for each row execute function tuvenaa_private.guard_test_environment();

create function public.reserve_live_membership_payment(p_user uuid, p_reference text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  account public.account_access%rowtype;
  payment public.membership_live_payments%rowtype;
  email text;
  initialize boolean := false;
begin
  if not public.live_membership_checkout_open() then
    raise exception 'Live payments are disabled' using errcode = '42501';
  end if;
  select * into account from public.account_access where user_id = p_user for update;
  if not found or account.role <> 'customer' or account.membership <> 'free' or account.membership_suspended_at is not null then
    raise exception 'Live checkout is not available for this account' using errcode = '42501';
  end if;
  select lower(identity.email) into email from auth.users as identity
    where identity.id = p_user and identity.email_confirmed_at is not null
      and (identity.banned_until is null or identity.banned_until <= now());
  if email is null then raise exception 'A confirmed email is required' using errcode = '42501'; end if;

  select * into payment from public.membership_live_payments
    where user_id = p_user and status <> 'failed' for update;
  if not found then
    insert into public.membership_live_payments(user_id, reference, customer_email)
      values (p_user, p_reference, email) returning * into payment;
    initialize := true;
  elsif payment.checkout_url is null and payment.initializing_at < now() - interval '30 seconds' then
    update public.membership_live_payments set initializing_at = now(), updated_at = now()
      where reference = payment.reference returning * into payment;
    initialize := true;
  end if;

  return jsonb_build_object('payment', to_jsonb(payment), 'initialize', initialize);
end;
$$;

create function public.record_live_membership_checkout(p_reference text, p_url text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not tuvenaa_private.payment_live_ready() or p_url is null then return false; end if;
  update public.membership_live_payments set checkout_url = p_url, status = 'pending', updated_at = now()
    where reference = p_reference and checkout_url is null and status in ('pending','verification_pending');
  return found;
end;
$$;

create function public.record_live_membership_result(
  p_reference text, p_state text, p_domain text default null, p_amount integer default null,
  p_currency text default null, p_email text default null, p_user uuid default null
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid;
  payment public.membership_live_payments%rowtype;
begin
  if not tuvenaa_private.payment_live_ready() then
    raise exception 'Live payments are disabled' using errcode = '42501';
  end if;
  select user_id into owner_id from public.membership_live_payments where reference = p_reference;
  if not found then return null; end if;
  -- Lock in the same order as checkout reservation so callbacks and webhooks serialize.
  perform from public.account_access where user_id = owner_id for update;
  select * into strict payment from public.membership_live_payments where reference = p_reference for update;

  if p_state is null or p_state not in ('successful','failed','cancelled','verification_pending') then
    raise exception 'Invalid payment state' using errcode = '22023';
  end if;
  if p_state = 'successful' and (
    p_domain is distinct from 'live' or p_amount is distinct from payment.amount_kobo
    or p_currency is distinct from payment.currency or lower(p_email) is distinct from payment.customer_email
    or p_user is distinct from payment.user_id
  ) then
    raise exception 'The verified payment does not match the checkout' using errcode = '22023';
  end if;
  if payment.status in ('successful','failed') then return payment.status; end if;

  -- An inconclusive retry must not erase the customer's previous cancellation.
  if payment.status = 'cancelled' and p_state = 'verification_pending' then return payment.status; end if;
  update public.membership_live_payments set status = p_state, updated_at = now(),
    verified_at = case when p_state = 'successful' then now() else null end where reference = p_reference;
  if p_state = 'successful' then
    update public.account_access
    set membership = 'premium', membership_activated_at = coalesce(membership_activated_at, now())
    where user_id = payment.user_id and role = 'customer';
    if not found then
      raise exception 'Verified payment requires administrative reconciliation' using errcode = '22023';
    end if;
  end if;
  return p_state;
end;
$$;

revoke execute on function tuvenaa_private.payment_live_ready(), tuvenaa_private.block_live_demo(), tuvenaa_private.guard_live_environment(),
  tuvenaa_private.guard_test_environment(),
  public.live_membership_checkout_open(), public.reserve_live_membership_payment(uuid,text),
  public.record_live_membership_checkout(text,text),
  public.record_live_membership_result(text,text,text,integer,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.live_membership_checkout_open(), public.reserve_live_membership_payment(uuid,text),
  public.record_live_membership_checkout(text,text),
  public.record_live_membership_result(text,text,text,integer,text,text,uuid) to service_role;

commit;
