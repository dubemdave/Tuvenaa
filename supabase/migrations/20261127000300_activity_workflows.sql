begin;

create table public.activity_categories (
  id text primary key,
  title text not null,
  position smallint not null unique
);

insert into public.activity_categories (id, title, position) values
  ('music', 'Playing Music', 1), ('skills', 'Remote Job', 2), ('kids', 'Kids Assignment', 3),
  ('video', 'Celebrity Video', 4), ('culture', 'Chat Foreigners', 5);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references public.activity_categories (id),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 3 and 800),
  activity_type text not null check (activity_type in ('text', 'quiz', 'written', 'audio', 'video')),
  reward_points integer not null check (reward_points between 0 and 1000),
  estimated_minutes integer not null check (estimated_minutes between 1 and 720),
  available boolean not null default false,
  published boolean not null default false,
  service_payment_required boolean not null default true,
  is_demo boolean not null default false,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tuvenaa_private.activity_content (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  instructions text not null check (char_length(btrim(instructions)) between 3 and 12000),
  questions jsonb not null default '[]',
  answer_key jsonb not null default '[]',
  media_key text,
  media_type text,
  rights_confirmed boolean not null default false,
  check ((media_key is null) = (media_type is null))
);

create table public.activity_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.account_access (user_id) on delete cascade,
  activity_id uuid not null references public.activities (id),
  activity_title text not null,
  request_id uuid not null,
  status text not null check (status in ('submitted', 'under_review', 'rejected', 'completed')),
  response jsonb not null,
  reward_points integer not null check (reward_points between 0 and 1000),
  activity_revision integer not null check (activity_revision > 0),
  review_note text check (char_length(review_note) <= 1000),
  created_at timestamptz not null default now(),
  assessed_at timestamptz,
  unique (user_id, request_id),
  unique (id, user_id, activity_id)
);

create unique index one_pending_activity_submission on public.activity_submissions (user_id, activity_id)
  where status in ('submitted', 'under_review');
create index customer_activity_submissions on public.activity_submissions (user_id, activity_id, created_at desc);

create table public.activity_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.account_access (user_id) on delete cascade,
  activity_id uuid not null references public.activities (id),
  submission_id uuid not null unique,
  activity_title text not null,
  points_awarded integer not null check (points_awarded between 0 and 1000),
  completed_at timestamptz not null default now(),
  unique (user_id, activity_id),
  foreign key (submission_id, user_id, activity_id) references public.activity_submissions (id, user_id, activity_id) on delete cascade
);

create index customer_completion_time on public.activity_completions (user_id, completed_at desc);

alter table public.tune_point_events
  add column transaction_type text not null default 'welcome',
  add column activity_id uuid references public.activities (id),
  add column submission_id uuid,
  add foreign key (submission_id, user_id, activity_id) references public.activity_submissions (id, user_id, activity_id) on delete cascade,
  add constraint tune_point_event_kind check (
    (transaction_type = 'welcome' and event_key = 'welcome' and activity_id is null and submission_id is null)
    or (transaction_type = 'opening_balance' and event_key = 'opening_balance' and activity_id is null and submission_id is null)
    or (transaction_type = 'activity_completion' and activity_id is not null and submission_id is not null
        and points > 0 and event_key = 'activity:' || activity_id::text)
  );

insert into public.tune_point_events (user_id, event_key, points, transaction_type)
select account.user_id, 'opening_balance', account.tune_points - coalesce(sum(event.points), 0), 'opening_balance'
from public.account_access as account
left join public.tune_point_events as event on event.user_id = account.user_id
group by account.user_id, account.tune_points
having account.tune_points <> coalesce(sum(event.points), 0);

create index customer_points_time on public.tune_point_events (user_id, created_at desc);

create table public.administrator_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  operation text not null,
  target_id uuid not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.activity_categories enable row level security;
alter table public.activities enable row level security;
alter table public.activity_submissions enable row level security;
alter table public.activity_completions enable row level security;
alter table public.administrator_audit enable row level security;
alter table tuvenaa_private.activity_content enable row level security;

revoke all on public.activity_categories, public.activities, public.activity_submissions,
  public.activity_completions, public.administrator_audit, tuvenaa_private.activity_content
  from public, anon, authenticated;
grant select on public.activity_categories, public.activities, public.activity_submissions,
  public.activity_completions, public.administrator_audit to authenticated;

create policy "Read activity categories" on public.activity_categories for select to authenticated using (true);
create policy "Read permitted activity listings" on public.activities for select to authenticated using (
  exists (select 1 from public.account_access where user_id = (select auth.uid()) and
    (role = 'administrator' or (membership = 'premium' and published)))
);
create policy "Read own submissions" on public.activity_submissions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own completions" on public.activity_completions for select to authenticated using ((select auth.uid()) = user_id);
create policy "Administrators read audit" on public.administrator_audit for select to authenticated using (
  exists (select 1 from public.account_access where user_id = (select auth.uid()) and role = 'administrator')
);

create function tuvenaa_private.require_activity_admin()
returns uuid language plpgsql stable security invoker set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists (select 1 from public.account_access where user_id = actor and role = 'administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return actor;
end;
$$;

create function tuvenaa_private.activity_media_valid(p_key text, p_type text)
returns boolean language sql stable set search_path = ''
as $$ select p_key is null and p_type is null $$;

create function public.save_activity(p_activity uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  item uuid;
  kind text := p_data->>'activity_type';
  prompts jsonb := coalesce(p_data->'questions', '[]');
  answers jsonb := coalesce(p_data->'answer_key', '[]');
  prompt jsonb;
  answer jsonb;
  n integer;
  media_key text := nullif(btrim(p_data->>'media_key'), '');
  media_type text := nullif(btrim(p_data->>'media_type'), '');
begin
  if jsonb_typeof(p_data) is distinct from 'object'
     or kind is null or kind not in ('text','quiz','written','audio','video')
     or jsonb_typeof(prompts) is distinct from 'array' or jsonb_typeof(answers) is distinct from 'array' then
    raise exception 'Invalid activity format' using errcode = '22023';
  end if;
  if kind = 'quiz' then
    if jsonb_array_length(prompts) not between 1 and 20 or jsonb_array_length(prompts) <> jsonb_array_length(answers) then
      raise exception 'Quizzes require 1–20 questions and a matching answer key' using errcode = '22023';
    end if;
    for n in 0..jsonb_array_length(prompts)-1 loop
      prompt := prompts->n;
      answer := answers->n;
      if jsonb_typeof(prompt) is distinct from 'object'
         or jsonb_typeof(prompt->'prompt') is distinct from 'string'
         or char_length(btrim(prompt->>'prompt')) not between 1 and 500
         or jsonb_typeof(prompt->'choices') is distinct from 'array'
         or jsonb_typeof(answer) is distinct from 'number' or (answer #>> '{}') !~ '^[0-5]$' then
        raise exception 'Invalid quiz question or answer' using errcode = '22023';
      end if;
      if jsonb_array_length(prompt->'choices') not between 2 and 6 or (answer #>> '{}')::integer >= jsonb_array_length(prompt->'choices')
         or exists (select 1 from jsonb_array_elements(prompt->'choices') as choice(value)
                    where jsonb_typeof(value) <> 'string' or char_length(btrim(value #>> '{}')) not between 1 and 300) then
        raise exception 'Invalid quiz choices' using errcode = '22023';
      end if;
    end loop;
    -- Only the prompt and choices are kept in the customer-visible question data.
    select jsonb_agg(jsonb_build_object('prompt', value->'prompt', 'choices', value->'choices') order by ord)
    into prompts from jsonb_array_elements(prompts) with ordinality as question(value, ord);
  elsif prompts <> '[]' or answers <> '[]' then
    raise exception 'Only quizzes accept questions and an answer key' using errcode = '22023';
  end if;
  if not tuvenaa_private.activity_media_valid(media_key, media_type)
     or (media_type is not null and (kind not in ('audio','video') or split_part(media_type, '/', 1) <> kind)) then
    raise exception 'Media type, size or storage key is unavailable' using errcode = '22023';
  end if;

  if p_activity is null then
    insert into public.activities (category_id, title, description, activity_type, reward_points, estimated_minutes,
      available, service_payment_required, is_demo)
    values (p_data->>'category_id', btrim(p_data->>'title'), btrim(p_data->>'description'), kind,
      (p_data->>'reward_points')::integer, (p_data->>'estimated_minutes')::integer,
      coalesce((p_data->>'available')::boolean, false), coalesce((p_data->>'service_payment_required')::boolean, true),
      coalesce((p_data->>'is_demo')::boolean, false))
    returning id into item;
  else
    update public.activities
    set category_id = p_data->>'category_id', title = btrim(p_data->>'title'), description = btrim(p_data->>'description'),
        activity_type = kind, reward_points = (p_data->>'reward_points')::integer,
        estimated_minutes = (p_data->>'estimated_minutes')::integer,
        available = coalesce((p_data->>'available')::boolean, false),
        service_payment_required = coalesce((p_data->>'service_payment_required')::boolean, true),
        is_demo = coalesce((p_data->>'is_demo')::boolean, false), published = false,
        revision = revision + 1, updated_at = now()
    where id = p_activity returning id into item;
    if item is null then raise exception 'Activity not found' using errcode = 'P0002'; end if;
  end if;
  insert into tuvenaa_private.activity_content as content (activity_id, instructions, questions, answer_key, media_key, media_type, rights_confirmed)
  values (item, btrim(p_data->>'instructions'), prompts, answers, media_key, media_type,
    coalesce((p_data->>'rights_confirmed')::boolean, false))
  on conflict (activity_id) do update set instructions = excluded.instructions, questions = excluded.questions,
    answer_key = excluded.answer_key, media_key = excluded.media_key, media_type = excluded.media_type,
    rights_confirmed = excluded.rights_confirmed;
  insert into public.administrator_audit (actor_id, operation, target_id, details) values
    (actor, case when p_activity is null then 'activity.created' else 'activity.updated' end, item,
     jsonb_build_object('published', false, 'reward_points', (p_data->>'reward_points')::integer));
  return item;
end;
$$;

create function public.set_activity_publication(p_activity uuid, p_published boolean)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  item public.activities%rowtype;
  content tuvenaa_private.activity_content%rowtype;
begin
  select * into item from public.activities where id = p_activity for update;
  if not found then raise exception 'Activity not found' using errcode = 'P0002'; end if;
  select * into content from tuvenaa_private.activity_content where activity_id = item.id;
  if p_published is null or (p_published and (not coalesce(content.rights_confirmed, false)
       or not tuvenaa_private.activity_media_valid(content.media_key, content.media_type)
       or (item.activity_type in ('audio','video') and content.media_key is null))) then
    raise exception 'Confirm content rights and attach the required private media before publication' using errcode = '22023';
  end if;
  if item.published <> p_published then
    update public.activities set published = p_published, updated_at = now() where id = item.id;
    insert into public.administrator_audit (actor_id, operation, target_id)
    values (actor, case when p_published then 'activity.published' else 'activity.unpublished' end, item.id);
  end if;
  return item.id;
end;
$$;

create function public.get_activity_content(p_activity uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('instructions', content.instructions, 'questions', content.questions,
    'media_key', content.media_key, 'media_type', content.media_type)
  from public.activities as activity
  join tuvenaa_private.activity_content as content on content.activity_id = activity.id
  join public.account_access as account on account.user_id = (select auth.uid())
  where activity.id = p_activity and activity.published and activity.available
    and not activity.service_payment_required and content.rights_confirmed and account.membership = 'premium'
    and tuvenaa_private.activity_media_valid(content.media_key, content.media_type)
$$;

create function tuvenaa_private.complete_activity(p_submission uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  attempt public.activity_submissions%rowtype;
  completed uuid;
begin
  select * into strict attempt from public.activity_submissions where id = p_submission;
  insert into public.activity_completions (user_id, activity_id, submission_id, activity_title, points_awarded)
  values (attempt.user_id, attempt.activity_id, attempt.id, attempt.activity_title, attempt.reward_points)
  on conflict (user_id, activity_id) do nothing returning id into completed;
  if completed is null then return; end if;

  if attempt.reward_points > 0 then
    insert into public.tune_point_events (user_id, event_key, points, transaction_type, activity_id, submission_id)
    values (attempt.user_id, 'activity:' || attempt.activity_id::text, attempt.reward_points,
      'activity_completion', attempt.activity_id, attempt.id);
  end if;
  update public.account_access
  set tune_points = tune_points + attempt.reward_points, completed_activities = completed_activities + 1
  where user_id = attempt.user_id;
  update public.activity_submissions set status = 'completed', assessed_at = now() where id = attempt.id;
end;
$$;

create function public.submit_activity(p_activity uuid, p_request uuid, p_response jsonb, p_revision integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  account public.account_access%rowtype;
  item public.activities%rowtype;
  content tuvenaa_private.activity_content%rowtype;
  attempt public.activity_submissions%rowtype;
  previous_activity uuid;
  answer jsonb;
  n integer;
begin
  select * into account from public.account_access where user_id = actor for update;
  if not found or account.membership <> 'premium' then raise exception 'Premium access required' using errcode = '42501'; end if;
  select * into attempt from public.activity_submissions where user_id = actor and request_id = p_request;
  if found then
    if attempt.activity_id <> p_activity then raise exception 'Request already used' using errcode = '22023'; end if;
    return jsonb_build_object('id', attempt.id, 'status', attempt.status);
  end if;

  select * into item from public.activities where id = p_activity for share;
  select * into content from tuvenaa_private.activity_content where activity_id = p_activity;
  if item.id is null or not item.published or not item.available or item.service_payment_required
     or not coalesce(content.rights_confirmed, false)
     or not tuvenaa_private.activity_media_valid(content.media_key, content.media_type) then
    raise exception 'Activity unavailable' using errcode = '42501';
  end if;
  if item.revision is distinct from p_revision then raise exception 'Activity changed; reload before submitting' using errcode = '40001'; end if;

  select submission_id into previous_activity from public.activity_completions where user_id = actor and activity_id = item.id;
  if found then return jsonb_build_object('id', previous_activity, 'status', 'completed'); end if;
  select * into attempt from public.activity_submissions where user_id = actor and activity_id = item.id and status in ('submitted','under_review');
  if found then return jsonb_build_object('id', attempt.id, 'status', attempt.status); end if;

  if p_request is null or jsonb_typeof(p_response) is distinct from 'object' or pg_column_size(p_response) > 24000 then
    raise exception 'Invalid submission' using errcode = '22023';
  end if;
  if item.activity_type = 'quiz' then
    if jsonb_typeof(p_response->'choices') is distinct from 'array' then raise exception 'Answer every question' using errcode = '22023'; end if;
    if jsonb_array_length(p_response->'choices') <> jsonb_array_length(content.questions) then
      raise exception 'Answer every question' using errcode = '22023';
    end if;
    for n in 0..jsonb_array_length(content.questions)-1 loop
      answer := (p_response->'choices')->n;
      if jsonb_typeof(answer) is distinct from 'number' or (answer #>> '{}') !~ '^[0-5]$'
         or (answer #>> '{}')::integer >= jsonb_array_length((content.questions->n)->'choices') then
        raise exception 'Invalid quiz choice' using errcode = '22023';
      end if;
    end loop;
    p_response := jsonb_build_object('choices', p_response->'choices');
  else
    if jsonb_typeof(p_response->'text') is distinct from 'string' or char_length(btrim(p_response->>'text')) not between 1 and 4000 then
      raise exception 'Enter a response between 1 and 4000 characters' using errcode = '22023';
    end if;
    p_response := jsonb_build_object('text', btrim(p_response->>'text'));
  end if;

  insert into public.activity_submissions (user_id, activity_id, activity_title, request_id, status, response, reward_points, activity_revision)
  values (actor, item.id, item.title, p_request, 'submitted', p_response, item.reward_points, item.revision) returning * into attempt;
  if item.activity_type = 'quiz' then
    if p_response->'choices' = content.answer_key then
      perform tuvenaa_private.complete_activity(attempt.id);
    else
      update public.activity_submissions set status = 'rejected', assessed_at = now(),
        review_note = 'Some answers were incorrect. You can try again.' where id = attempt.id;
    end if;
  end if;
  select * into strict attempt from public.activity_submissions where id = attempt.id;
  return jsonb_build_object('id', attempt.id, 'status', attempt.status);
end;
$$;

create function public.review_activity_submission(p_submission uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := tuvenaa_private.require_activity_admin();
  attempt public.activity_submissions%rowtype;
  customer uuid;
  member public.membership_status;
begin
  if p_decision is null or p_decision not in ('under_review','approve','reject') or coalesce(char_length(p_note), 0) > 1000 then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  select user_id into customer from public.activity_submissions where id = p_submission;
  if not found then raise exception 'Submission not found' using errcode = 'P0002'; end if;
  select membership into member from public.account_access where user_id = customer for update;
  select * into attempt from public.activity_submissions where id = p_submission for update;
  if actor = customer then raise exception 'Administrators cannot review their own submissions' using errcode = '42501'; end if;
  if attempt.status not in ('submitted','under_review') or attempt.status = p_decision then
    return jsonb_build_object('id', attempt.id, 'status', attempt.status);
  end if;
  if p_decision = 'approve' and member is distinct from 'premium' then
    raise exception 'Customer membership is no longer eligible' using errcode = '42501';
  end if;
  update public.activity_submissions set review_note = nullif(btrim(p_note), ''),
    status = case when p_decision = 'reject' then 'rejected' else 'under_review' end,
    assessed_at = case when p_decision = 'reject' then now() else null end where id = attempt.id;
  if p_decision = 'approve' then perform tuvenaa_private.complete_activity(attempt.id); end if;
  select * into strict attempt from public.activity_submissions where id = p_submission;
  insert into public.administrator_audit (actor_id, operation, target_id, details)
  values (actor, 'submission.' || p_decision, attempt.id, jsonb_build_object('status', attempt.status));
  return jsonb_build_object('id', attempt.id, 'status', attempt.status);
end;
$$;

create function public.list_activity_submissions(p_status text default 'submitted', p_offset integer default 0)
returns setof public.activity_submissions language plpgsql stable security definer set search_path = ''
as $$
begin
  perform tuvenaa_private.require_activity_admin();
  if p_status is null or p_status not in ('submitted','under_review','rejected','completed') or p_offset is null or p_offset < 0 then
    raise exception 'Invalid review filter' using errcode = '22023';
  end if;
  return query select * from public.activity_submissions where status = p_status
    order by created_at desc, id desc limit 50 offset p_offset;
end;
$$;

create function public.get_activity_admin_draft(p_activity uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare draft jsonb;
begin
  perform tuvenaa_private.require_activity_admin();
  select to_jsonb(activity) || (to_jsonb(content) - 'activity_id') into draft
  from public.activities as activity
  join tuvenaa_private.activity_content as content on content.activity_id = activity.id
  where activity.id = p_activity;
  if draft is null then raise exception 'Activity not found' using errcode = 'P0002'; end if;
  return draft;
end;
$$;

create function public.get_activity_dashboard()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'today_completed', (select count(*) from public.activity_completions
      where user_id = account.user_id and completed_at >=
        (date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')
        and completed_at < ((date_trunc('day', now() at time zone 'Africa/Lagos') + interval '1 day') at time zone 'Africa/Lagos')),
    'pending_submissions', (select count(*) from public.activity_submissions
      where user_id = account.user_id and status in ('submitted','under_review'))
  ) from public.account_access as account where account.user_id = (select auth.uid())
$$;

revoke execute on function tuvenaa_private.require_activity_admin(),
  tuvenaa_private.activity_media_valid(text,text), tuvenaa_private.complete_activity(uuid)
  from public, anon, authenticated;

revoke execute on function public.save_activity(uuid,jsonb), public.set_activity_publication(uuid,boolean),
  public.get_activity_content(uuid), public.submit_activity(uuid,uuid,jsonb,integer),
  public.review_activity_submission(uuid,text,text), public.list_activity_submissions(text,integer),
  public.get_activity_admin_draft(uuid), public.get_activity_dashboard()
  from public, anon, authenticated;
grant execute on function public.save_activity(uuid,jsonb), public.set_activity_publication(uuid,boolean),
  public.get_activity_content(uuid), public.submit_activity(uuid,uuid,jsonb,integer),
  public.review_activity_submission(uuid,text,text), public.list_activity_submissions(text,integer),
  public.get_activity_admin_draft(uuid), public.get_activity_dashboard()
  to authenticated;

commit;
