begin;

-- Manual payment acceptance is independent of all Paystack settings.
-- The database owner must explicitly arm this production-only workflow.
create table tuvenaa_private.manual_transfer_environment (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into tuvenaa_private.manual_transfer_environment default values;
alter table tuvenaa_private.manual_transfer_environment enable row level security;
revoke all on tuvenaa_private.manual_transfer_environment from public, anon, authenticated, service_role;

-- Separate manual confirmations: no fabricated Paystack transaction or reference.
create table tuvenaa_private.manual_membership_confirmations (
  user_id uuid primary key references public.account_access(user_id) on delete restrict,
  bank_reference text not null unique check (bank_reference ~ '^[A-Z0-9._/-]{6,120}$'),
  amount_kobo integer not null default 650000 check (amount_kobo = 650000),
  currency text not null default 'NGN' check (currency = 'NGN'),
  confirmed_by uuid references auth.users(id) on delete set null,
  note text not null check (char_length(btrim(note)) between 5 and 300),
  confirmed_at timestamptz not null default now()
);
alter table tuvenaa_private.manual_membership_confirmations enable row level security;
revoke all on tuvenaa_private.manual_membership_confirmations from public, anon, authenticated, service_role;

create function tuvenaa_private.manual_transfer_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from tuvenaa_private.manual_transfer_environment where enabled)
    and not exists (select from tuvenaa_private.payment_test_environment where enabled)
    and not exists (select from public.membership_test_payments)
    and not exists (select from tuvenaa_private.test_premium_entitlements)
    and not exists (select from public.activities where is_demo);
$$;

create function public.manual_membership_transfer_available(p_customer uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(p_customer = (select auth.uid()), false)
    and tuvenaa_private.manual_transfer_ready()
    and exists (
      select from public.account_access a join auth.users u on u.id = a.user_id
      where a.user_id = p_customer and a.role = 'customer' and a.membership = 'free'
        and a.membership_suspended_at is null and u.email_confirmed_at is not null
        and (u.banned_until is null or u.banned_until <= now())
    )
    -- A still-resumable Paystack payment must be reconciled first.
    and not exists (select from public.membership_live_payments where user_id = p_customer and status <> 'failed');
$$;

create function public.manual_membership_confirmation_open()
returns boolean language sql stable security definer set search_path = ''
as $$
  select tuvenaa_private.manual_transfer_ready()
    and exists (
      select from public.account_access a join auth.users u on u.id = a.user_id
      where a.user_id = (select auth.uid()) and a.role = 'administrator'
        and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until <= now())
    );
$$;

alter table public.membership_access_history
  drop constraint membership_access_history_action_check,
  add constraint membership_access_history_action_check
    check (action in ('suspended', 'restored', 'activated'));

create function public.confirm_manual_membership_transfer(
  p_customer uuid, p_bank_reference text, p_note text, p_confirmed boolean
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  member public.account_access%rowtype;
  bank_ref text := upper(btrim(p_bank_reference));
  confirmation_note text := btrim(p_note);
  activated_at timestamptz := now();
begin
  if not public.manual_membership_confirmation_open() then
    raise exception 'Manual payment confirmation is disabled' using errcode = '42501';
  end if;
  if p_confirmed is distinct from true or bank_ref is null or bank_ref !~ '^[A-Z0-9._/-]{6,120}$'
      or char_length(coalesce(confirmation_note, '')) not between 5 and 300 then
    raise exception 'Confirm the received funds and provide the bank transaction reference and note' using errcode = '22023';
  end if;

  -- The same account lock used by Paystack's checkout reservation prevents
  -- a concurrent reservation and manual activation from granting twice.
  select * into member from public.account_access where user_id = p_customer and role = 'customer' for update;
  if not found then raise exception 'Customer not found' using errcode = 'P0002'; end if;
  if member.membership <> 'free' or member.membership_suspended_at is not null then
    raise exception 'Customer already has a membership' using errcode = '40001';
  end if;
  if not exists (select from auth.users where id = p_customer and email_confirmed_at is not null
      and (banned_until is null or banned_until <= now())) then
    raise exception 'A verified and unrestricted customer is required' using errcode = '42501';
  end if;
  if exists (select from public.membership_live_payments where user_id = p_customer and status <> 'failed') then
    raise exception 'Resolve the existing Paystack payment before manual confirmation' using errcode = '40001';
  end if;

  insert into tuvenaa_private.manual_membership_confirmations
    (user_id, bank_reference, confirmed_by, note, confirmed_at)
  values (member.user_id, bank_ref, actor, confirmation_note, activated_at);
  update public.account_access
    set membership = 'premium', membership_activated_at = activated_at
    where user_id = member.user_id;
  insert into public.membership_access_history (user_id, actor_id, action, reason)
    values (member.user_id, actor, 'activated', 'Manual bank transfer · ' || bank_ref || ' · ' || confirmation_note);
  insert into public.administrator_audit (actor_id, operation, target_id, details)
    values (actor, 'membership.manual_transfer_confirmed', member.user_id,
      jsonb_build_object('reason', confirmation_note, 'bank_reference', bank_ref, 'amount_kobo', 650000, 'currency', 'NGN'));
  return jsonb_build_object('activated_at', activated_at);
end;
$$;

revoke execute on function tuvenaa_private.manual_transfer_ready() from public, anon, authenticated, service_role;
revoke execute on function public.manual_membership_transfer_available(uuid),
  public.manual_membership_confirmation_open(), public.confirm_manual_membership_transfer(uuid,text,text,boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.manual_membership_transfer_available(uuid),
  public.manual_membership_confirmation_open(), public.confirm_manual_membership_transfer(uuid,text,text,boolean)
  to authenticated;

commit;
