begin;

-- A database administrator enables this singleton only on the isolated payment test project.
create table tuvenaa_private.payment_test_environment (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into tuvenaa_private.payment_test_environment default values;
alter table tuvenaa_private.payment_test_environment enable row level security;
revoke all on tuvenaa_private.payment_test_environment from public, anon, authenticated, service_role;

create table public.membership_test_payments (
  reference text primary key check (reference ~ '^TVN-T-[a-f0-9]{32}$'),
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
create unique index one_current_membership_test_payment on public.membership_test_payments(user_id)
  where status <> 'failed';
create index membership_test_payments_created on public.membership_test_payments(created_at desc, reference desc);

create table tuvenaa_private.test_premium_entitlements (
  user_id uuid primary key references public.account_access(user_id) on delete restrict,
  payment_reference text unique not null,
  activated_at timestamptz not null default now(),
  foreign key (user_id, payment_reference) references public.membership_test_payments(user_id, reference)
);
alter table tuvenaa_private.test_premium_entitlements enable row level security;
revoke all on tuvenaa_private.test_premium_entitlements from public, anon, authenticated, service_role;

alter table public.membership_test_payments enable row level security;
revoke all on public.membership_test_payments from public, anon, authenticated, service_role;
grant select on public.membership_test_payments to authenticated, service_role;
create policy "Customers and administrators can read test payment records"
on public.membership_test_payments for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select from public.account_access where user_id = (select auth.uid()) and role = 'administrator'
  )
);

create function tuvenaa_private.payment_test_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from tuvenaa_private.payment_test_environment where enabled);
$$;

create function tuvenaa_private.has_test_premium(p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select tuvenaa_private.payment_test_enabled() and exists (
    select from tuvenaa_private.test_premium_entitlements where user_id = p_user
  );
$$;

create function public.has_my_test_premium()
returns boolean language sql stable security definer set search_path = ''
as $$
  select tuvenaa_private.has_test_premium((select auth.uid()));
$$;

create function public.reserve_test_membership_payment(p_user uuid, p_reference text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  account public.account_access%rowtype;
  payment public.membership_test_payments%rowtype;
  email text;
  initialize boolean := false;
begin
  if not tuvenaa_private.payment_test_enabled() then
    raise exception 'Payment test mode is disabled' using errcode = '42501';
  end if;
  select * into account from public.account_access where user_id = p_user for update;
  if not found or account.role <> 'customer' or account.membership <> 'free' or account.membership_suspended_at is not null
     or tuvenaa_private.has_test_premium(p_user) then
    raise exception 'Test checkout is not available for this account' using errcode = '42501';
  end if;
  select lower(identity.email) into email from auth.users as identity
    where identity.id = p_user and identity.email_confirmed_at is not null;
  if email is null then raise exception 'A confirmed email is required' using errcode = '42501'; end if;

  select * into payment from public.membership_test_payments
    where user_id = p_user and status <> 'failed' for update;
  if not found then
    insert into public.membership_test_payments(user_id, reference, customer_email)
      values (p_user, p_reference, email) returning * into payment;
    initialize := true;
  elsif payment.checkout_url is null and payment.initializing_at < now() - interval '30 seconds' then
    update public.membership_test_payments set initializing_at = now(), updated_at = now()
      where reference = payment.reference returning * into payment;
    initialize := true;
  end if;

  return jsonb_build_object('payment', to_jsonb(payment), 'initialize', initialize);
end;
$$;

create function public.record_test_membership_checkout(p_reference text, p_url text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not tuvenaa_private.payment_test_enabled() or p_url is null then return false; end if;
  update public.membership_test_payments set checkout_url = p_url, status = 'pending', updated_at = now()
    where reference = p_reference and checkout_url is null and status in ('pending','verification_pending');
  return found;
end;
$$;

create function public.record_test_membership_result(
  p_reference text, p_state text, p_domain text default null, p_amount integer default null,
  p_currency text default null, p_email text default null, p_user uuid default null
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid;
  payment public.membership_test_payments%rowtype;
begin
  if not tuvenaa_private.payment_test_enabled() then
    raise exception 'Payment test mode is disabled' using errcode = '42501';
  end if;
  select user_id into owner_id from public.membership_test_payments where reference = p_reference;
  if not found then return null; end if;
  -- Lock in the same order as checkout reservation so callbacks and webhooks serialize.
  perform from public.account_access where user_id = owner_id for update;
  select * into strict payment from public.membership_test_payments where reference = p_reference for update;

  if p_state is null or p_state not in ('successful','failed','cancelled','verification_pending') then
    raise exception 'Invalid payment state' using errcode = '22023';
  end if;
  if p_state = 'successful' and (
    p_domain is distinct from 'test' or p_amount is distinct from payment.amount_kobo
    or p_currency is distinct from payment.currency or lower(p_email) is distinct from payment.customer_email
    or p_user is distinct from payment.user_id
  ) then
    raise exception 'The verified payment does not match the checkout' using errcode = '22023';
  end if;
  if payment.status in ('successful','failed') then return payment.status; end if;

  -- An inconclusive retry must not erase the customer's previous cancellation.
  if payment.status = 'cancelled' and p_state = 'verification_pending' then return payment.status; end if;
  update public.membership_test_payments set status = p_state, updated_at = now(),
    verified_at = case when p_state = 'successful' then now() else null end where reference = p_reference;
  if p_state = 'successful' then
    insert into tuvenaa_private.test_premium_entitlements(user_id, payment_reference)
      values (payment.user_id, payment.reference);
  end if;
  return p_state;
end;
$$;

revoke execute on function tuvenaa_private.payment_test_enabled(), tuvenaa_private.has_test_premium(uuid),
  public.has_my_test_premium(), public.reserve_test_membership_payment(uuid,text),
  public.record_test_membership_checkout(text,text),
  public.record_test_membership_result(text,text,text,integer,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.has_my_test_premium() to authenticated;
grant execute on function public.reserve_test_membership_payment(uuid,text), public.record_test_membership_checkout(text,text),
  public.record_test_membership_result(text,text,text,integer,text,text,uuid) to service_role;


-- Keep the existing publication, suspension, content and private Storage checks.
drop policy "Read permitted activity listings" on public.activities;
create policy "Read permitted activity listings" on public.activities for select to authenticated using (
  exists (select 1 from public.account_access where user_id = (select auth.uid()) and
    (role = 'administrator' or ((membership = 'premium' or public.has_my_test_premium())
       and membership_suspended_at is null and published and archived_at is null)))
);

create or replace function public.get_activity_content(p_activity uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('instructions', content.instructions, 'questions', content.questions,
    'media_key', content.media_key, 'media_type', content.media_type,
    'completion_requirements', content.completion_requirements, 'passing_percent', content.passing_percent)
  from public.activities as activity
  join tuvenaa_private.activity_content as content on content.activity_id = activity.id
  join public.account_access as account on account.user_id = (select auth.uid())
  where activity.id = p_activity and activity.published and activity.available and activity.archived_at is null
    and not activity.service_payment_required and content.rights_confirmed and (account.membership = 'premium' or tuvenaa_private.has_test_premium(account.user_id))
    and account.membership_suspended_at is null
    and tuvenaa_private.activity_media_valid(content.media_key, content.media_type)
$$;

create or replace function public.submit_activity(p_activity uuid, p_request uuid, p_response jsonb, p_revision integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  account public.account_access%rowtype;
  item public.activities%rowtype;
  content tuvenaa_private.activity_content%rowtype;
  attempt public.activity_submissions%rowtype;
  completed_submission uuid;
  answer jsonb;
  n integer;
  correct integer := 0;
begin
  select * into account from public.account_access where user_id = actor for update;
  if not found or (account.membership <> 'premium' and not tuvenaa_private.has_test_premium(actor)) or account.membership_suspended_at is not null then
    raise exception 'Active Premium access required' using errcode = '42501';
  end if;
  select * into attempt from public.activity_submissions where user_id = actor and request_id = p_request;
  if found then
    if attempt.activity_id <> p_activity then raise exception 'Request already used' using errcode = '22023'; end if;
    return jsonb_build_object('id', attempt.id, 'status', attempt.status);
  end if;

  select * into item from public.activities where id = p_activity for share;
  select * into content from tuvenaa_private.activity_content where activity_id = p_activity;
  if item.id is null or not item.published or not item.available or item.archived_at is not null
     or item.service_payment_required or not coalesce(content.rights_confirmed, false)
     or not tuvenaa_private.activity_media_valid(content.media_key, content.media_type) then
    raise exception 'Activity unavailable' using errcode = '42501';
  end if;
  if item.revision is distinct from p_revision then raise exception 'Activity changed; reload before submitting' using errcode = '40001'; end if;

  select submission_id into completed_submission from public.activity_completions where user_id = actor and activity_id = item.id;
  if found then return jsonb_build_object('id', completed_submission, 'status', 'completed'); end if;
  select * into attempt from public.activity_submissions where user_id = actor and activity_id = item.id and status in ('submitted','under_review');
  if found then return jsonb_build_object('id', attempt.id, 'status', attempt.status); end if;

  if p_request is null or jsonb_typeof(p_response) is distinct from 'object' or pg_column_size(p_response) > 24000 then
    raise exception 'Invalid submission' using errcode = '22023';
  end if;
  if item.activity_type = 'quiz' then
    if jsonb_typeof(p_response->'choices') is distinct from 'array' then
      raise exception 'Answer every question' using errcode = '22023';
    end if;
    if jsonb_array_length(p_response->'choices') <> jsonb_array_length(content.questions) then
      raise exception 'Answer every question' using errcode = '22023';
    end if;
    for n in 0..jsonb_array_length(content.questions)-1 loop
      answer := (p_response->'choices')->n;
      if jsonb_typeof(answer) is distinct from 'number' or (answer #>> '{}') !~ '^[0-5]$' then
        raise exception 'Invalid quiz choice' using errcode = '22023';
      end if;
      if (answer #>> '{}')::integer >= jsonb_array_length((content.questions->n)->'choices') then
        raise exception 'Invalid quiz choice' using errcode = '22023';
      end if;
      if answer = (content.answer_key->n) then correct := correct + 1; end if;
    end loop;
    p_response := jsonb_build_object('choices', p_response->'choices');
  else
    if jsonb_typeof(p_response->'text') is distinct from 'string' or char_length(btrim(p_response->>'text')) not between 1 and 4000 then
      raise exception 'Enter a response between 1 and 4000 characters' using errcode = '22023';
    end if;
    p_response := jsonb_build_object('text', btrim(p_response->>'text'));
  end if;

  insert into public.activity_submissions (user_id, activity_id, activity_title, request_id, status, response, reward_points,
    activity_revision, review_requirements, review_category_id)
  values (actor, item.id, item.title, p_request, 'submitted', p_response, item.reward_points, item.revision,
    coalesce(content.completion_requirements, content.instructions), item.category_id)
  returning * into attempt;
  if item.activity_type = 'quiz' then
    if correct * 100 >= content.passing_percent * jsonb_array_length(content.questions) then
      perform tuvenaa_private.complete_activity(attempt.id);
    else
      update public.activity_submissions set status = 'rejected', assessed_at = now(),
        review_note = 'This attempt did not meet the pass mark. You can try again.' where id = attempt.id;
    end if;
  end if;
  select * into strict attempt from public.activity_submissions where id = attempt.id;
  return jsonb_build_object('id', attempt.id, 'status', attempt.status);
end;
$$;

create or replace function public.review_activity_submission(p_submission uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  attempt public.activity_submissions%rowtype;
  customer uuid;
  member public.account_access%rowtype;
  note text := nullif(btrim(p_note), '');
begin
  if p_decision is null or p_decision not in ('under_review','approve','reject')
      or coalesce(char_length(note), 0) > 1000 then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  select user_id into customer from public.activity_submissions where id = p_submission;
  if not found then raise exception 'Submission not found' using errcode = 'P0002'; end if;
  select * into member from public.account_access where user_id = customer for update;
  select * into strict attempt from public.activity_submissions where id = p_submission for update;
  if actor = customer then raise exception 'Administrators cannot review their own submissions' using errcode = '42501'; end if;
  if attempt.status not in ('submitted','under_review') or attempt.status = p_decision then
    return jsonb_build_object('id', attempt.id, 'status', attempt.status);
  end if;
  if p_decision = 'reject' and coalesce(char_length(note), 0) < 5 then
    raise exception 'Provide a reason for rejecting this submission' using errcode = '22023';
  end if;
  if p_decision = 'approve' and ((member.membership is distinct from 'premium' and not tuvenaa_private.has_test_premium(customer)) or member.membership_suspended_at is not null) then
    raise exception 'Customer membership is no longer eligible' using errcode = '42501';
  end if;

  update public.activity_submissions set review_note = note, reviewed_by = actor, reviewed_at = now(),
    status = case when p_decision = 'reject' then 'rejected' else 'under_review' end,
    assessed_at = case when p_decision = 'reject' then now() else null end where id = attempt.id;
  if p_decision = 'approve' then perform tuvenaa_private.complete_activity(attempt.id); end if;
  select * into strict attempt from public.activity_submissions where id = p_submission;
  insert into public.administrator_audit (actor_id, operation, target_id, details)
  values (actor, 'submission.' || p_decision, attempt.id,
    jsonb_strip_nulls(jsonb_build_object('status', attempt.status, 'feedback', note, 'activity_title', attempt.activity_title)));
  return jsonb_build_object('id', attempt.id, 'status', attempt.status);
end;
$$;

create or replace function tuvenaa_private.can_read_activity_media(p_key text, p_type text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.account_access where user_id = (select auth.uid()) and role = 'administrator')
  or exists (
    select 1 from public.activities as activity
    join tuvenaa_private.activity_content as content on content.activity_id = activity.id
    join public.account_access as account on account.user_id = (select auth.uid())
    where content.media_key = p_key and content.media_type = p_type and content.rights_confirmed
      and activity.published and activity.available and activity.archived_at is null
      and not activity.service_payment_required and (account.membership = 'premium' or tuvenaa_private.has_test_premium(account.user_id))
      and account.membership_suspended_at is null
  )
$$;

commit;
