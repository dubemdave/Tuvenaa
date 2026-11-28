begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tuvenaa-activity-media', 'tuvenaa-activity-media', false, 26214400,
  array['audio/mpeg','audio/mp4','audio/wav','video/mp4','video/webm']);

create function tuvenaa_private.valid_activity_media_object(p_key text, p_metadata jsonb)
returns boolean language sql immutable set search_path = ''
as $$
  select coalesce(
    char_length(p_key) <= 240
    and p_key ~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\.(mp3|m4a|wav|mp4|webm)$'
    and p_metadata->>'mimetype' = case regexp_replace(p_key, '^.*\.', '')
      when 'mp3' then 'audio/mpeg' when 'm4a' then 'audio/mp4' when 'wav' then 'audio/wav'
      when 'mp4' then 'video/mp4' when 'webm' then 'video/webm' end
    and case when p_metadata->>'size' ~ '^[0-9]{1,8}$'
      then (p_metadata->>'size')::integer between 1 and 26214400 else false end,
    false
  )
$$;

create or replace function tuvenaa_private.activity_media_valid(p_key text, p_type text)
returns boolean language sql stable set search_path = ''
as $$
  select case when p_key is null then p_type is null else exists (
    select 1 from storage.objects as object
    where object.bucket_id = 'tuvenaa-activity-media' and object.name = p_key
      and object.metadata->>'mimetype' = p_type
      and tuvenaa_private.valid_activity_media_object(p_key, object.metadata)
  ) end
$$;

create function tuvenaa_private.can_read_activity_media(p_key text, p_type text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.activities as activity
    join tuvenaa_private.activity_content as content on content.activity_id = activity.id
    join public.account_access as account on account.user_id = (select auth.uid())
    where content.media_key = p_key and content.media_type = p_type and content.rights_confirmed
      and activity.published and activity.available and not activity.service_payment_required
      and account.membership = 'premium'
  )
$$;

revoke execute on function tuvenaa_private.valid_activity_media_object(text,jsonb),
  tuvenaa_private.can_read_activity_media(text,text) from public, anon, authenticated;
grant execute on function tuvenaa_private.valid_activity_media_object(text,jsonb),
  tuvenaa_private.can_read_activity_media(text,text) to authenticated;

-- Restrictive policies prevent existing broad Storage grants from widening this bucket's access.
create policy "Require authentication for activity media"
on storage.objects as restrictive for select to public using (
  bucket_id <> 'tuvenaa-activity-media' or current_user = 'authenticated'
);
create policy "Require eligible authenticated activity media reads"
on storage.objects as restrictive for select to authenticated using (
  bucket_id <> 'tuvenaa-activity-media' or (
    storage.allow_any_operation(array['object.get_authenticated_info','object.get_authenticated'])
    and tuvenaa_private.valid_activity_media_object(name, metadata)
    and tuvenaa_private.can_read_activity_media(name, metadata->>'mimetype')
  )
);
create policy "Allow activity media reads subject to restrictions"
on storage.objects for select to authenticated using (bucket_id = 'tuvenaa-activity-media');
create policy "Prevent direct activity media insertion"
on storage.objects as restrictive for insert to anon, authenticated
with check (bucket_id <> 'tuvenaa-activity-media');
create policy "Prevent direct activity media modification"
on storage.objects as restrictive for update to anon, authenticated
using (bucket_id <> 'tuvenaa-activity-media') with check (bucket_id <> 'tuvenaa-activity-media');
create policy "Prevent direct activity media deletion"
on storage.objects as restrictive for delete to anon, authenticated
using (bucket_id <> 'tuvenaa-activity-media');

commit;
