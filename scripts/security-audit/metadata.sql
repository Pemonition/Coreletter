BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '2s';
SELECT json_build_object(
  'transaction_read_only', current_setting('transaction_read_only') = 'on',
  'backend_tls', (SELECT bool_or(ssl) FROM pg_stat_ssl WHERE pid = pg_backend_pid()),
  'role', (SELECT json_build_object(
    'superuser', rolsuper, 'create_role', rolcreaterole, 'create_database', rolcreatedb,
    'bypass_rls', rolbypassrls, 'replication', rolreplication, 'can_login', rolcanlogin
  ) FROM pg_roles WHERE rolname = current_user),
  'grants', (SELECT json_build_object(
    'public_tables', count(*),
    'owned_public_tables', count(*) FILTER (WHERE c.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)),
    'select_tables', count(*) FILTER (WHERE has_table_privilege(c.oid, 'SELECT')),
    'insert_tables', count(*) FILTER (WHERE has_table_privilege(c.oid, 'INSERT')),
    'update_tables', count(*) FILTER (WHERE has_table_privilege(c.oid, 'UPDATE')),
    'delete_tables', count(*) FILTER (WHERE has_table_privilege(c.oid, 'DELETE')),
    'truncate_tables', count(*) FILTER (WHERE has_table_privilege(c.oid, 'TRUNCATE')),
    'schema_create', has_schema_privilege('public', 'CREATE'),
    'database_create', has_database_privilege(current_database(), 'CREATE')
  ) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')),
  'schema', (SELECT json_build_object(
    'expected_table_count', count(*),
    'present_expected_table_count', count(*) FILTER (WHERE to_regclass(format('public.%I', name)) IS NOT NULL),
    'migration_table_present', to_regclass('public."__EFMigrationsHistory"') IS NOT NULL,
    'key_table_present', to_regclass('public."DataProtectionKeys"') IS NOT NULL
  ) FROM unnest(ARRAY['Members', 'MemberInterests', 'Posts', 'Saved', 'Reports', 'FeedItems',
    'Stories', 'StoryAudits', 'UsageMonths', 'UsageReservations', 'DataProtectionKeys', 'ContentLikes', 'StoryVideoAssets']) AS name)
);
ROLLBACK;
