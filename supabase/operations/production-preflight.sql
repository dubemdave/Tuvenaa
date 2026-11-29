-- Read-only release checks. Run after applying migrations to a freshly provisioned production project.
begin read only;

select
  (select count(*) from auth.users) as account_count,
  (select count(*) from public.activities where is_demo) as demo_activities,
  (select count(*) from public.activities where not is_demo and published and available and archived_at is null) as published_genuine_activities,
  (select count(*) from tuvenaa_private.starter_activity_imports) as imported_starter_activities,
  (select count(*) from storage.objects where bucket_id = 'tuvenaa-activity-media') as private_activity_objects,
  (select count(*) from public.membership_test_payments) as test_payments,
  (select count(*) from tuvenaa_private.test_premium_entitlements) as test_entitlements,
  (select count(*) from public.membership_live_payments) as live_payments,
  (select not enabled from tuvenaa_private.payment_test_environment where singleton) as test_mode_disabled,
  (select not enabled and not accept_new from tuvenaa_private.payment_live_environment where singleton) as live_mode_disabled,
  to_regprocedure('tuvenaa_auth_test.before_signup(jsonb)') is null as development_signup_hook_absent,
  exists (
    select from storage.buckets where id = 'tuvenaa-activity-media' and not public
  ) as activity_bucket_private,
  (select count(*) = 5 from pg_catalog.pg_tables where schemaname = 'public' and rowsecurity
     and tablename in ('profiles', 'account_access', 'activities', 'activity_submissions', 'tune_point_events'))
    as customer_data_rls,
  exists (
    select from pg_catalog.pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'Require eligible authenticated activity media reads' and permissive = 'RESTRICTIVE'
  ) as storage_customer_access_restricted,
  exists (
    select from pg_catalog.pg_trigger where tgrelid = 'auth.users'::regclass
      and tgname = 'create_tuvenaa_customer' and tgenabled in ('O', 'A')
  ) as customer_signup_trigger_enabled,
  not has_table_privilege('authenticated', 'public.account_access', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'public.tune_point_events', 'INSERT, UPDATE, DELETE')
    as customer_role_and_rewards_read_only,
  (select relrowsecurity from pg_catalog.pg_class where oid = 'public.membership_live_payments'::regclass) as live_ledger_rls,
  not has_table_privilege('authenticated', 'public.membership_live_payments', 'INSERT, UPDATE, DELETE') as customer_ledger_read_only,
  not has_function_privilege('anon', 'public.record_live_membership_result(text,text,text,integer,text,text,uuid)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.record_live_membership_result(text,text,text,integer,text,text,uuid)', 'EXECUTE')
    and has_function_privilege('service_role', 'public.record_live_membership_result(text,text,text,integer,text,text,uuid)', 'EXECUTE')
    as activation_service_only;

rollback;
