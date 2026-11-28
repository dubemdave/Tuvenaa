-- Run only on the isolated tuvenaa-dev project. This is an opt-in fixture, not a migration.
begin;

do $development$
declare
  demo jsonb;
  activity_id uuid;
  administrator_id uuid;
  created_now boolean;
  previous_revision integer;
begin
  if not tuvenaa_private.payment_test_enabled() then
    raise exception 'Development demos require the isolated payment test environment';
  end if;

  select account.user_id into strict administrator_id
  from public.account_access as account
  join auth.users as identity on identity.id = account.user_id
  where account.role = 'administrator'
    and identity.email_confirmed_at is not null
    and (identity.banned_until is null or identity.banned_until <= now());
  perform set_config('request.jwt.claim.sub', administrator_id::text, true);
  perform pg_advisory_xact_lock(hashtext('tuvenaa_phase6_demo_activities'));

  for demo in select value from jsonb_array_elements($fixtures$
  [
    {
      "category_id": "music",
      "title": "Demo: Count a rhythm",
      "description": "Read a simple four-beat pattern and identify the repeating pulse.",
      "instructions": "Count one, two, three, four at an even pace. Repeat this twice, tapping only on one and three.",
      "activity_type": "quiz",
      "questions": [{"prompt": "Which beats did you tap in each group of four?", "choices": ["One and three", "Two and four", "All four beats"]}],
      "answer_key": [0],
      "completion_requirements": "Identify the tapped beats."
    },
    {
      "category_id": "skills",
      "title": "Demo: Write a handoff note",
      "description": "Practise writing a clear handoff for a fictional team document.",
      "instructions": "Imagine you finished the first draft of a shared checklist and it needs review. Write a short note that explains what is ready, who should review it, and when the next update is due. Use fictional names only.",
      "activity_type": "written",
      "completion_requirements": "Include a clear status, an assigned next step, and a deadline."
    },
    {
      "category_id": "kids",
      "title": "Demo: Grow the number pattern",
      "description": "Solve a short counting exercise, with a parent or guardian if needed.",
      "instructions": "Look at this sequence: 3, 6, 9, 12. Find the amount added each time, then choose the number that comes next.",
      "activity_type": "quiz",
      "questions": [{"prompt": "Which number comes immediately after 12?", "choices": ["14", "15", "18"]}],
      "answer_key": [1],
      "completion_requirements": "Choose the next number in the pattern."
    },
    {
      "category_id": "video",
      "title": "Demo: Spot the opening hook",
      "description": "Use an original text storyboard to identify what draws a viewer into a short clip.",
      "instructions": "Read this fictional storyboard: A presenter sets out three identical boxes and asks, ‘Which box contains the sound?’ The presenter then shakes each box and explains the reveal.",
      "activity_type": "quiz",
      "questions": [{"prompt": "Which moment is the opening hook?", "choices": ["The explanation at the end", "The opening question about the boxes", "The credits after the reveal"]}],
      "answer_key": [1],
      "completion_requirements": "Identify the opening question that makes the viewer curious."
    },
    {
      "category_id": "culture",
      "title": "Demo: Compare a greeting",
      "description": "Compare two morning greetings in an offline written exercise.",
      "instructions": "‘Good morning’ and ‘Buenos días’ are common morning greetings in English and Spanish. Write one short example of when you might use each greeting. Use imaginary situations and avoid sharing personal information.",
      "activity_type": "written",
      "completion_requirements": "Include a plausible context for both greetings."
    }
  ]
  $fixtures$::jsonb)
  loop
    demo := jsonb_build_object(
      'is_demo', true, 'available', true, 'service_payment_required', false,
      'rights_confirmed', true, 'reward_points', 5, 'estimated_minutes', 3
    ) || demo;

    if exists (select from public.activities where title = demo->>'title' and not is_demo) then
      raise exception 'A genuine activity already uses the planned demo title';
    end if;
    select id into activity_id from public.activities
    where title = demo->>'title' and category_id = demo->>'category_id' and is_demo;
    created_now := activity_id is null;
    if created_now then
      activity_id := public.save_activity(null, demo);
      if (select published from public.activities where id = activity_id) is distinct from false then
        raise exception 'Expected the new activity to be a draft';
      end if;
    elsif exists (select from public.activities where id = activity_id and archived_at is not null) then
      raise exception 'An existing demo is archived and must stay archived';
    end if;
    perform public.set_activity_publication(activity_id, true);

    if created_now and demo->>'category_id' = 'music' then
      perform public.set_activity_publication(activity_id, false);
      select revision into previous_revision from public.activities where id = activity_id and not published;
      if not found then raise exception 'Demo could not be unpublished'; end if;
      perform public.save_activity(activity_id, demo || jsonb_build_object(
        'expected_revision', previous_revision,
        'description', 'Read a simple four-beat pattern and identify the pulse by tapping two beats.'
      ));
      if not exists (select from public.activities where id = activity_id and not published and revision = previous_revision + 1) then
        raise exception 'Expected the saved edit to create a new draft revision';
      end if;
      perform public.set_activity_publication(activity_id, true);
    end if;
  end loop;
end
$development$;

select category_id, title, activity_type, published, is_demo
from public.activities
where is_demo and title in (
  'Demo: Count a rhythm',
  'Demo: Write a handoff note',
  'Demo: Grow the number pattern',
  'Demo: Spot the opening hook',
  'Demo: Compare a greeting'
)
order by category_id;

commit;
