begin;

alter table public.account_access
  add column membership_suspended_at timestamptz,
  add column membership_activated_at timestamptz,
  add constraint suspension_requires_premium check (membership_suspended_at is null or membership = 'premium');

create table public.membership_access_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.account_access (user_id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('suspended', 'restored')),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  created_at timestamptz not null default now()
);
create index membership_access_history_customer on public.membership_access_history (user_id, created_at desc);
alter table public.membership_access_history enable row level security;
revoke all on public.membership_access_history from public, anon, authenticated;
grant select on public.membership_access_history to authenticated;
create policy "Administrators read membership access history" on public.membership_access_history for select to authenticated using (
  exists (select 1 from public.account_access where user_id = (select auth.uid()) and role = 'administrator')
);

create function public.set_membership_access(p_customer uuid, p_suspended boolean, p_reason text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  member public.account_access%rowtype;
  action_name text;
begin
  if p_suspended is null or char_length(coalesce(btrim(p_reason), '')) not between 5 and 500 then
    raise exception 'Provide the reason for changing membership access' using errcode = '22023';
  end if;
  select * into member from public.account_access where user_id = p_customer and role = 'customer' for update;
  if not found then raise exception 'Customer not found' using errcode = 'P0002'; end if;
  if member.membership <> 'premium' then raise exception 'Existing Premium membership required' using errcode = '42501'; end if;
  if (member.membership_suspended_at is not null) = p_suspended then
    return jsonb_build_object('suspended_at', member.membership_suspended_at);
  end if;

  action_name := case when p_suspended then 'suspended' else 'restored' end;
  update public.account_access
  set membership_suspended_at = case when p_suspended then now() end
  where user_id = member.user_id returning * into member;
  insert into public.membership_access_history (user_id, actor_id, action, reason)
  values (member.user_id, actor, action_name, btrim(p_reason));
  insert into public.administrator_audit (actor_id, operation, target_id, details)
  values (actor, 'membership.' || action_name, member.user_id, jsonb_build_object('reason', btrim(p_reason)));
  return jsonb_build_object('suspended_at', member.membership_suspended_at);
end;
$$;

alter table public.activities add column archived_at timestamptz;
alter table public.activities add constraint archived_activity_is_unpublished check (archived_at is null or not published);
alter table tuvenaa_private.activity_content
  add column completion_requirements text check (char_length(completion_requirements) <= 1200),
  add column passing_percent integer not null default 100 check (passing_percent between 1 and 100);
alter table public.activity_submissions
  add column review_requirements text,
  add column review_category_id text references public.activity_categories(id),
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column reviewed_at timestamptz;

drop policy "Read permitted activity listings" on public.activities;
create policy "Read permitted activity listings" on public.activities for select to authenticated using (
  exists (select 1 from public.account_access where user_id = (select auth.uid()) and
    (role = 'administrator' or (membership = 'premium' and membership_suspended_at is null
      and published and archived_at is null)))
);

alter function public.save_activity(uuid,jsonb) set schema tuvenaa_private;
alter function public.set_activity_publication(uuid,boolean) set schema tuvenaa_private;
revoke execute on function tuvenaa_private.save_activity(uuid,jsonb),
  tuvenaa_private.set_activity_publication(uuid,boolean) from public, anon, authenticated;

create function public.save_activity(p_activity uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  record_before public.activities%rowtype;
  item uuid;
  requirements text := nullif(btrim(p_data->>'completion_requirements'), '');
  pass_rate integer := coalesce((p_data->>'passing_percent')::integer, 100);
  expected integer := (p_data->>'expected_revision')::integer;
begin
  if char_length(requirements) > 1200 or pass_rate not between 1 and 100
     or (p_data->>'activity_type' <> 'quiz' and pass_rate <> 100) then
    raise exception 'Invalid completion requirements' using errcode = '22023';
  end if;
  if p_activity is not null then
    select * into record_before from public.activities where id = p_activity for update;
    if not found then raise exception 'Activity not found' using errcode = 'P0002'; end if;
    if record_before.archived_at is not null then raise exception 'Archived activities are read-only' using errcode = '22023'; end if;
    if expected is not null and expected <> record_before.revision then
      raise exception 'Activity changed; reload and check the latest version' using errcode = '40001';
    end if;
  end if;

  item := tuvenaa_private.save_activity(p_activity, p_data);
  update tuvenaa_private.activity_content
  set completion_requirements = requirements, passing_percent = pass_rate
  where activity_id = item;
  return item;
end;
$$;

create function public.set_activity_publication(p_activity uuid, p_published boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tuvenaa_private.require_activity_admin();
  item public.activities%rowtype;
begin
  select * into item from public.activities where id = p_activity for update;
  if not found then raise exception 'Activity not found' using errcode = 'P0002'; end if;
  if item.archived_at is not null then raise exception 'Archived activities are read-only' using errcode = '22023'; end if;
  return tuvenaa_private.set_activity_publication(p_activity, p_published);
end;
$$;

create function public.archive_activity(p_activity uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := tuvenaa_private.require_activity_admin();
  item public.activities%rowtype;
begin
  if char_length(coalesce(btrim(p_reason), '')) not between 5 and 500 then
    raise exception 'Provide the reason for archiving the activity' using errcode = '22023';
  end if;
  select * into item from public.activities where id = p_activity for update;
  if not found then raise exception 'Activity not found' using errcode = 'P0002'; end if;
  if item.archived_at is null then
    update public.activities set archived_at = now(), published = false, available = false, updated_at = now()
    where id = item.id;
    insert into public.administrator_audit (actor_id, operation, target_id, details)
    values (actor, 'activity.archived', item.id, jsonb_build_object('reason', btrim(p_reason), 'title', item.title));
  end if;
  return item.id;
end;
$$;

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
    and not activity.service_payment_required and content.rights_confirmed and account.membership = 'premium'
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
  if not found or account.membership <> 'premium' or account.membership_suspended_at is not null then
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
  if p_decision = 'approve' and (member.membership is distinct from 'premium' or member.membership_suspended_at is not null) then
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

revoke execute on function public.set_membership_access(uuid,boolean,text), public.save_activity(uuid,jsonb),
  public.set_activity_publication(uuid,boolean), public.archive_activity(uuid,text) from public, anon, authenticated;
grant execute on function public.set_membership_access(uuid,boolean,text), public.save_activity(uuid,jsonb),
  public.set_activity_publication(uuid,boolean), public.archive_activity(uuid,text) to authenticated;

commit;
