-- REVIEW TEMPLATE ONLY. Does not create roles/credentials, transfer ownership or alter login memberships.
-- Execute only after operator approval against the reviewed database, with existing empty NOLOGIN groups.
\set ON_ERROR_STOP on
\if :{?apply_reviewed_runtime_grants}
\else
  \echo 'Missing explicit reviewed-role-separation confirmation; nothing applied.'
  DO $$ BEGIN RAISE EXCEPTION 'Runtime grant precondition failed; nothing applied'; END $$;
\endif
SELECT :'apply_reviewed_runtime_grants' = 'I_REVIEWED_ROLE_SEPARATION' AS approved \gset
\if :approved
\else
  \echo 'Role-separation confirmation rejected; nothing applied.'
  DO $$ BEGIN RAISE EXCEPTION 'Runtime grant precondition failed; nothing applied'; END $$;
\endif

BEGIN;
SELECT :'api_role' <> :'worker_role'
  AND :'api_role' <> :'owner_role' AND :'worker_role' <> :'owner_role'
  AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'owner_role'
    AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
    AND NOT rolreplication AND NOT rolbypassrls)
  AND (SELECT count(*) = 2 FROM pg_roles WHERE rolname IN (:'api_role', :'worker_role')
    AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
    AND NOT rolreplication AND NOT rolbypassrls)
  AND NOT EXISTS (SELECT 1 FROM pg_class WHERE relowner IN
    (SELECT oid FROM pg_roles WHERE rolname IN (:'api_role', :'worker_role')))
  AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member IN
    (SELECT oid FROM pg_roles WHERE rolname IN (:'api_role', :'worker_role')))
  AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'S')
      AND c.relowner <> (SELECT oid FROM pg_roles WHERE rolname = :'owner_role'))
  AS role_preconditions \gset
\if :role_preconditions
\else
  ROLLBACK;
  \echo 'Runtime groups must be distinct, NOLOGIN, nonprivileged, nonowners and without memberships; nothing applied.'
  DO $$ BEGIN RAISE EXCEPTION 'Runtime grant precondition failed; nothing applied'; END $$;
\endif

-- Reset only the two approved runtime groups; never the owner, other logins or PUBLIC.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM :"api_role", :"worker_role";
-- Table-level REVOKE does not remove old column ACLs. Reset those for these groups as well.
SELECT format('REVOKE ALL PRIVILEGES (%s) ON TABLE %I.%I FROM %I, %I',
  string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum), n.nspname, c.relname, :'api_role', :'worker_role')
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped
GROUP BY n.nspname, c.relname \gexec
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM :"api_role", :"worker_role";
REVOKE CREATE ON SCHEMA public FROM :"api_role", :"worker_role";
GRANT USAGE ON SCHEMA public TO :"api_role", :"worker_role";
SELECT format('GRANT CONNECT ON DATABASE %I TO %I, %I', current_database(), :'api_role', :'worker_role') \gexec

-- API: application authorization still scopes users/administrators; DB role is shared per API process.
GRANT SELECT ON public."Members", public."MemberInterests", public."Posts", public."Saved", public."Reports",
  public."ContentLikes", public."FeedItems", public."Stories", public."StoryAudits", public."StoryVideoAssets",
  public."UsageMonths", public."UsageReservations", public."DataProtectionKeys" TO :"api_role";
GRANT INSERT, UPDATE ON public."Members", public."UsageMonths", public."UsageReservations" TO :"api_role";
GRANT INSERT, DELETE ON public."MemberInterests", public."Saved", public."ContentLikes" TO :"api_role";
GRANT INSERT, UPDATE, DELETE ON public."Posts" TO :"api_role";
GRANT INSERT ON public."Reports", public."StoryAudits", public."DataProtectionKeys" TO :"api_role";
SELECT format('GRANT USAGE ON SEQUENCE %s TO %I',
  pg_get_serial_sequence('public."DataProtectionKeys"', 'Id'), :'api_role')
WHERE pg_get_serial_sequence('public."DataProtectionKeys"', 'Id') IS NOT NULL \gexec

-- Worker: collection, grouping, pipeline and video processing. No Members, auth keys or billing access.
GRANT SELECT ON public."FeedItems", public."Stories", public."StoryAudits", public."StoryVideoAssets" TO :"worker_role";
GRANT INSERT, UPDATE ON public."FeedItems" TO :"worker_role";
GRANT INSERT, UPDATE, DELETE ON public."Stories", public."StoryVideoAssets" TO :"worker_role";
GRANT INSERT ON public."StoryAudits" TO :"worker_role";
GRANT SELECT ("Topic", "MemberId") ON public."MemberInterests" TO :"worker_role";

-- PUBLIC/inherited grants can defeat REVOKE from one group: fail atomically instead of changing unrelated users.
SELECT NOT has_schema_privilege(:'api_role', 'public', 'CREATE')
  AND NOT has_schema_privilege(:'worker_role', 'public', 'CREATE')
  AND NOT has_database_privilege(:'api_role', current_database(), 'CREATE')
  AND NOT has_database_privilege(:'worker_role', current_database(), 'CREATE')
  AND NOT has_table_privilege(:'worker_role', 'public."Members"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  AND NOT has_table_privilege(:'worker_role', 'public."DataProtectionKeys"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  AND NOT has_table_privilege(:'api_role', 'public."__EFMigrationsHistory"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  AND NOT has_table_privilege(:'worker_role', 'public."__EFMigrationsHistory"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
  AND NOT EXISTS (SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND a.attnum > 0 AND NOT a.attisdropped
      AND c.relname IN ('Members', 'DataProtectionKeys', 'UsageMonths', 'UsageReservations', '__EFMigrationsHistory')
      AND has_column_privilege(:'worker_role', c.oid, a.attnum, 'SELECT,INSERT,UPDATE,REFERENCES'))
  AND NOT EXISTS (SELECT 1 FROM pg_attribute a
    WHERE a.attrelid = 'public."MemberInterests"'::regclass AND a.attnum > 0 AND NOT a.attisdropped
      AND a.attname NOT IN ('Topic', 'MemberId')
      AND has_column_privilege(:'worker_role', a.attrelid, a.attnum, 'SELECT,INSERT,UPDATE,REFERENCES'))
  AND NOT EXISTS (SELECT 1 FROM pg_attribute a
    WHERE a.attrelid = 'public."__EFMigrationsHistory"'::regclass AND a.attnum > 0 AND NOT a.attisdropped
      AND has_column_privilege(:'api_role', a.attrelid, a.attnum, 'SELECT,INSERT,UPDATE,REFERENCES'))
  AND NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND (has_table_privilege(:'api_role', c.oid, 'TRUNCATE') OR has_table_privilege(:'worker_role', c.oid, 'TRUNCATE')))
  AS grant_postconditions \gset
\if :grant_postconditions
  COMMIT;
  \echo 'Reviewed runtime group grants applied. Login-role separation and real app tests remain required.'
\else
  ROLLBACK;
  \echo 'PUBLIC, existing ownership or inherited privileges defeat isolation; all template changes rolled back.'
  DO $$ BEGIN RAISE EXCEPTION 'Runtime grant precondition failed; nothing applied'; END $$;
\endif
