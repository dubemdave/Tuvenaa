begin;

create view tuvenaa_private.admin_customers as
select account.user_id, profile.full_name, profile.username, identity.email,
  profile.phone, profile.created_at, account.membership, account.membership_suspended_at,
  account.membership_activated_at, account.tune_points, account.completed_activities,
  case when identity.banned_until > now() then 'restricted'
    when identity.email_confirmed_at is null then 'pending_verification'
    else 'verified' end as account_status
from public.account_access as account
join public.profiles as profile on profile.user_id = account.user_id
join auth.users as identity on identity.id = account.user_id
where account.role = 'customer';

create view tuvenaa_private.admin_audit_history as
select audit.id, audit.actor_id, profile.full_name as actor_name, audit.operation,
  audit.target_id, audit.details, audit.created_at
from public.administrator_audit as audit
left join public.profiles as profile on profile.user_id = audit.actor_id;

create view tuvenaa_private.admin_submissions as
select attempt.id, attempt.user_id, attempt.activity_id, attempt.activity_title, attempt.status,
  attempt.reward_points, attempt.activity_revision, attempt.created_at, attempt.assessed_at,
  attempt.review_note, attempt.reviewed_by, attempt.reviewed_at, attempt.response,
  attempt.review_requirements, coalesce(attempt.review_category_id, item.category_id) as category_id,
  profile.full_name as customer_name, profile.username as customer_username, identity.email as customer_email,
  reviewer.full_name as reviewer_name
from public.activity_submissions as attempt
join public.activities as item on item.id = attempt.activity_id
join public.profiles as profile on profile.user_id = attempt.user_id
join auth.users as identity on identity.id = attempt.user_id
left join public.profiles as reviewer on reviewer.user_id = attempt.reviewed_by;

revoke all on tuvenaa_private.admin_customers, tuvenaa_private.admin_audit_history,
  tuvenaa_private.admin_submissions from public, anon, authenticated;
create index administrator_audit_recent on public.administrator_audit (created_at desc, id desc);

create function public.get_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform tuvenaa_private.require_activity_admin();
  return jsonb_build_object(
    'counts', jsonb_build_object(
      'customers', (select count(*) from tuvenaa_private.admin_customers),
      'free_members', (select count(*) from tuvenaa_private.admin_customers where membership = 'free'),
      'premium_members', (select count(*) from tuvenaa_private.admin_customers where membership = 'premium'),
      'published_activities', (select count(*) from public.activities where published),
      'draft_activities', (select count(*) from public.activities where not published and archived_at is null),
      'completed_activities', (select count(*) from public.activity_completions),
      'pending_submissions', (select count(*) from public.activity_submissions where status in ('submitted','under_review'))
    ),
    'customers', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc, recent.user_id desc)
      from (select user_id, full_name, username, membership, created_at from tuvenaa_private.admin_customers
        order by created_at desc, user_id desc limit 5) as recent), '[]'),
    'submissions', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc, recent.id desc)
      from (select id, activity_title, customer_name, status, created_at from tuvenaa_private.admin_submissions
        order by created_at desc, id desc limit 5) as recent), '[]'),
    'audit', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc, recent.id desc)
      from (select * from tuvenaa_private.admin_audit_history order by created_at desc, id desc limit 5) as recent), '[]')
  );
end;
$$;

create function public.list_admin_customers(p_search text, p_membership text, p_status text, p_page integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare needle text := lower(btrim(coalesce(p_search, '')));
begin
  perform tuvenaa_private.require_activity_admin();
  if p_page is null or p_page not between 1 and 10000 or char_length(needle) > 120
     or p_membership is null or p_membership not in ('all','free','premium','suspended')
     or p_status is null or p_status not in ('all','verified','pending_verification','restricted') then
    raise exception 'Invalid customer filters' using errcode = '22023';
  end if;
  return (
    with filtered as (
      select * from tuvenaa_private.admin_customers
      where (p_membership = 'all' or membership::text = p_membership
             or (p_membership = 'suspended' and membership_suspended_at is not null))
        and (p_status = 'all' or account_status = p_status)
        and (needle = '' or strpos(lower(full_name), needle) > 0 or strpos(lower(username), needle) > 0
             or strpos(lower(coalesce(email, '')), needle) > 0)
    ), listed as (
      select * from filtered order by created_at desc, user_id desc limit 20 offset (p_page - 1) * 20
    )
    select jsonb_build_object('rows', coalesce((select jsonb_agg(to_jsonb(listed) order by created_at desc, user_id desc) from listed), '[]'),
      'total', (select count(*) from filtered))
  );
end;
$$;

create function public.get_admin_customer(p_customer uuid, p_page integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare customer tuvenaa_private.admin_customers%rowtype;
begin
  perform tuvenaa_private.require_activity_admin();
  if p_page is null or p_page not between 1 and 10000 then raise exception 'Invalid customer history page' using errcode = '22023'; end if;
  select * into customer from tuvenaa_private.admin_customers where user_id = p_customer;
  if not found then return null; end if;
  return jsonb_build_object('customer', to_jsonb(customer),
    'completion_total', (select count(*) from public.activity_completions where user_id = p_customer),
    'points_total', (select count(*) from public.tune_point_events where user_id = p_customer),
    'membership_total', (select count(*) from public.membership_access_history where user_id = p_customer),
    'completions', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.completed_at desc, recent.id desc)
      from (select id, activity_title, points_awarded, completed_at from public.activity_completions
        where user_id = p_customer order by completed_at desc, id desc limit 20 offset (p_page - 1) * 20) as recent), '[]'),
    'points', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc, recent.event_key desc)
      from (select event_key, points, transaction_type, created_at from public.tune_point_events
        where user_id = p_customer order by created_at desc, event_key desc limit 20 offset (p_page - 1) * 20) as recent), '[]'),
    'membership_history', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.created_at desc, recent.id desc)
      from (select history.id, history.action, history.reason, history.created_at, profile.full_name as actor_name
        from public.membership_access_history as history left join public.profiles as profile on profile.user_id = history.actor_id
        where history.user_id = p_customer order by history.created_at desc, history.id desc limit 20 offset (p_page - 1) * 20) as recent), '[]')
  );
end;
$$;

create function public.list_admin_submissions(p_status text, p_customer text, p_category text, p_page integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare needle text := lower(btrim(coalesce(p_customer, '')));
begin
  perform tuvenaa_private.require_activity_admin();
  if p_page is null or p_page not between 1 and 10000 or char_length(needle) > 120
     or p_status is null or p_status not in ('all','pending','submitted','under_review','rejected','completed')
     or p_category is null or (p_category <> 'all' and not exists (select 1 from public.activity_categories where id = p_category)) then
    raise exception 'Invalid submission filters' using errcode = '22023';
  end if;
  return (
    with filtered as (
      select id, user_id, activity_id, activity_title, customer_name, customer_username, status, category_id, created_at
      from tuvenaa_private.admin_submissions
      where (p_status = 'all' or status = p_status or (p_status = 'pending' and status in ('submitted','under_review')))
        and (p_category = 'all' or category_id = p_category)
        and (needle = '' or user_id::text = needle or strpos(lower(customer_name), needle) > 0
             or strpos(lower(customer_username), needle) > 0 or strpos(lower(coalesce(customer_email, '')), needle) > 0)
    ), listed as (
      select * from filtered order by created_at desc, id desc limit 20 offset (p_page - 1) * 20
    )
    select jsonb_build_object('rows', coalesce((select jsonb_agg(to_jsonb(listed) order by created_at desc, id desc) from listed), '[]'),
      'total', (select count(*) from filtered))
  );
end;
$$;

create function public.get_admin_submission(p_submission uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare item tuvenaa_private.admin_submissions%rowtype;
begin
  perform tuvenaa_private.require_activity_admin();
  select * into item from tuvenaa_private.admin_submissions where id = p_submission;
  return case when found then to_jsonb(item) else null end;
end;
$$;

create function public.list_admin_audit(p_page integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform tuvenaa_private.require_activity_admin();
  if p_page is null or p_page not between 1 and 10000 then raise exception 'Invalid audit page' using errcode = '22023'; end if;
  return jsonb_build_object(
    'rows', coalesce((select jsonb_agg(to_jsonb(recent) order by created_at desc, id desc)
      from (select * from tuvenaa_private.admin_audit_history order by created_at desc, id desc limit 20 offset (p_page - 1) * 20) as recent), '[]'),
    'total', (select count(*) from tuvenaa_private.admin_audit_history)
  );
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
      and not activity.service_payment_required and account.membership = 'premium' and account.membership_suspended_at is null
  )
$$;

drop policy "Prevent direct activity media insertion" on storage.objects;
create policy "Prevent anonymous activity media insertion"
on storage.objects as restrictive for insert to anon with check (bucket_id <> 'tuvenaa-activity-media');
create policy "Restrict activity media insertion to administrators"
on storage.objects as restrictive for insert to authenticated with check (
  bucket_id <> 'tuvenaa-activity-media' or exists (
    select 1 from public.account_access where user_id = (select auth.uid()) and role = 'administrator')
);
create policy "Administrators can upload private activity media"
on storage.objects for insert to authenticated with check (bucket_id = 'tuvenaa-activity-media');

revoke execute on function public.get_admin_overview(), public.list_admin_customers(text,text,text,integer),
  public.get_admin_customer(uuid,integer), public.list_admin_submissions(text,text,text,integer),
  public.get_admin_submission(uuid), public.list_admin_audit(integer) from public, anon, authenticated;
grant execute on function public.get_admin_overview(), public.list_admin_customers(text,text,text,integer),
  public.get_admin_customer(uuid,integer), public.list_admin_submissions(text,text,text,integer),
  public.get_admin_submission(uuid), public.list_admin_audit(integer) to authenticated;

commit;
