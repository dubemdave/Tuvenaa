begin;

create or replace function tuvenaa_private.save_activity(p_activity uuid, p_data jsonb)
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
  if kind = 'quiz' or (kind in ('audio','video') and prompts <> '[]') then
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
         or (prompt ? 'interaction' and coalesce(prompt->>'interaction', '') not in ('entry','pictures','memory'))
         or (prompt->>'interaction' = 'memory' and (jsonb_typeof(prompt->'cue') is distinct from 'string'
             or char_length(btrim(prompt->>'cue')) not between 1 and 300))
         or jsonb_typeof(answer) is distinct from 'number' or (answer #>> '{}') !~ '^[0-5]$' then
        raise exception 'Invalid quiz question or answer' using errcode = '22023';
      end if;
      if jsonb_array_length(prompt->'choices') not between (case when prompt->>'interaction' = 'entry' then 1 else 2 end) and 6 or (answer #>> '{}')::integer >= jsonb_array_length(prompt->'choices')
         or exists (select 1 from jsonb_array_elements(prompt->'choices') as choice(value)
                    where jsonb_typeof(value) <> 'string' or char_length(btrim(value #>> '{}')) not between 1 and 300) then
        raise exception 'Invalid quiz choices' using errcode = '22023';
      end if;
    end loop;
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'prompt', value->'prompt', 'choices', value->'choices', 'interaction', value->'interaction',
      'cue', case when value->>'interaction' = 'memory' then value->'cue' end)) order by ord)
    into prompts from jsonb_array_elements(prompts) with ordinality as question(value, ord);
  elsif prompts <> '[]' or answers <> '[]' then
    raise exception 'Only quizzes and media challenges accept questions' using errcode = '22023';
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

create or replace function public.save_activity(p_activity uuid, p_data jsonb)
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
     or (coalesce(p_data->'questions', '[]') = '[]' and pass_rate <> 100) then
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

create or replace function public.get_activity_content(p_activity uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('instructions', content.instructions, 'questions', (
    select coalesce(jsonb_agg(case when question->>'interaction' = 'entry'
      then jsonb_set(question, '{choices}', '[]'::jsonb) else question end order by position), '[]'::jsonb)
    from jsonb_array_elements(content.questions) with ordinality as prompts(question, position)
  ),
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
  if jsonb_array_length(content.questions) > 0 then
    if jsonb_typeof(p_response->'choices') is distinct from 'array' then
      raise exception 'Answer every question' using errcode = '22023';
    end if;
    if jsonb_array_length(p_response->'choices') <> jsonb_array_length(content.questions) then
      raise exception 'Answer every question' using errcode = '22023';
    end if;
    for n in 0..jsonb_array_length(content.questions)-1 loop
      answer := (p_response->'choices')->n;
      if content.questions->n->>'interaction' = 'entry' then
        if jsonb_typeof(answer) is distinct from 'string' or char_length(btrim(answer #>> '{}')) not between 1 and 300 then
          raise exception 'Enter a valid answer' using errcode = '22023';
        end if;
        if lower(btrim(answer #>> '{}')) = lower(btrim(content.questions->n->'choices'->>((content.answer_key->>n)::integer))) then
          correct := correct + 1;
        end if;
        continue;
      end if;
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
  if jsonb_array_length(content.questions) > 0 then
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

-- Keep imports idempotent even across simultaneous jobs. Repeat imports leave edits and archival intact.
create table tuvenaa_private.starter_activity_imports (
  source_key text primary key,
  activity_id uuid not null references public.activities(id) on delete restrict
);
alter table tuvenaa_private.starter_activity_imports enable row level security;
revoke all on table tuvenaa_private.starter_activity_imports from public, anon, authenticated;

create function public.import_starter_activity(p_key text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  item uuid;
begin
  perform tuvenaa_private.require_activity_admin();
  if p_key is null or p_key !~ '^[a-z0-9][a-z0-9-]{2,69}$' then
    raise exception 'Invalid activity source' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('tuvenaa.starter.' || p_key, 0));
  select activity_id into item from tuvenaa_private.starter_activity_imports where source_key = p_key;
  if found then return jsonb_build_object('id', item, 'created', false); end if;
  item := public.save_activity(null, p_data);
  insert into tuvenaa_private.starter_activity_imports (source_key, activity_id) values (p_key, item);
  return jsonb_build_object('id', item, 'created', true);
end;
$$;
revoke execute on function public.import_starter_activity(text,jsonb) from public, anon, authenticated;
grant execute on function public.import_starter_activity(text,jsonb) to authenticated;

commit;
