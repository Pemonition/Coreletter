-- MANUAL OPERATOR FILE: Hugo alone replaces the TWO password declarations below and executes.
-- Keep this versioned file unchanged: enter real values only in a private operational copy/editor.
-- Prefer a private client with query history/logging disabled; Neon SQL Editor/history may retain plaintext.
-- Never paste real values into chat, tools, Git, screenshots or an agent-visible browser snapshot.
-- Unchanged placeholders fail before any role/credential is created. This file does not update app secrets.
BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '2s';

DO $operator$
DECLARE
  placeholder CONSTANT text := 'REPLACE_WITH_32_RANDOM_ALPHANUMERIC_CHARACTERS';
  -- ONLY HUGO EDITS THESE TWO DECLARATIONS, USING TWO DIFFERENT FRESH RANDOM PASSWORDS:
  api_password text := 'REPLACE_WITH_32_RANDOM_ALPHANUMERIC_CHARACTERS';
  worker_password text := 'REPLACE_WITH_32_RANDOM_ALPHANUMERIC_CHARACTERS';
BEGIN
  IF api_password=placeholder OR worker_password=placeholder THEN
    RAISE EXCEPTION 'Manual password entry required; no roles created';
  END IF;
  IF api_password !~ '^[A-Za-z0-9]{32,128}$' OR worker_password !~ '^[A-Za-z0-9]{32,128}$'
      OR api_password=worker_password THEN
    RAISE EXCEPTION 'Use two distinct fresh random alphanumeric passwords of 32 to 128 characters; no roles created';
  END IF;
  IF current_database()<>'neondb' OR current_user<>'neondb_owner' THEN
    RAISE EXCEPTION 'Unexpected database or operator; no roles created';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('coreletter_api_app','coreletter_worker_app')) THEN
    RAISE EXCEPTION 'Runtime login aliases already exist; no password reset or change attempted';
  END IF;
  IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('coreletter_owner','coreletter_api_runtime','coreletter_worker_runtime')
      AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)<>3 THEN
    RAISE EXCEPTION 'Expected nonprivileged NOLOGIN permission profiles are missing or invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_auth_members WHERE member IN
      (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_runtime','coreletter_worker_runtime')))
      OR EXISTS (SELECT 1 FROM pg_class WHERE relowner IN
        (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_runtime','coreletter_worker_runtime'))) THEN
    RAISE EXCEPTION 'Runtime profiles have unexpected memberships or object ownership';
  END IF;

  -- Fixed identifiers plus format(%L) avoid SQL interpolation of unquoted secret values.
  EXECUTE format('CREATE ROLE coreletter_api_app LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',api_password);
  EXECUTE format('CREATE ROLE coreletter_worker_app LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',worker_password);
  GRANT coreletter_api_runtime TO coreletter_api_app WITH ADMIN FALSE, INHERIT TRUE, SET FALSE;
  GRANT coreletter_worker_runtime TO coreletter_worker_app WITH ADMIN FALSE, INHERIT TRUE, SET FALSE;

  IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('coreletter_api_app','coreletter_worker_app')
      AND rolcanlogin AND rolinherit AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls)<>2
      OR (SELECT count(*) FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.member JOIN pg_roles p ON p.oid=m.roleid
          WHERE (a.rolname='coreletter_api_app' AND p.rolname='coreletter_api_runtime'
              OR a.rolname='coreletter_worker_app' AND p.rolname='coreletter_worker_runtime')
            AND m.inherit_option AND NOT m.set_option AND NOT m.admin_option)<>2
      OR (SELECT count(*) FROM pg_auth_members WHERE member IN
          (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_app','coreletter_worker_app')))<>2 THEN
    RAISE EXCEPTION 'Runtime login privilege or membership postconditions failed';
  END IF;
  IF pg_has_role('coreletter_api_app','coreletter_owner','MEMBER')
      OR pg_has_role('coreletter_worker_app','coreletter_owner','MEMBER')
      OR NOT has_table_privilege('coreletter_api_app','public."Members"','SELECT')
      OR NOT has_table_privilege('coreletter_api_app','public."Members"','INSERT')
      OR NOT has_table_privilege('coreletter_api_app','public."DataProtectionKeys"','INSERT')
      OR has_schema_privilege('coreletter_api_app','public','CREATE')
      OR has_schema_privilege('coreletter_worker_app','public','CREATE') THEN
    RAISE EXCEPTION 'Runtime permissions do not match approved profiles';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND a.attnum>0 AND NOT a.attisdropped
        AND c.relname IN ('Members','DataProtectionKeys','UsageMonths','UsageReservations','__EFMigrationsHistory')
        AND has_column_privilege('coreletter_worker_app',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES')) THEN
    RAISE EXCEPTION 'Worker login has unexpected auth/key/billing/history access';
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Avoid forwarding dynamic CREATE ROLE diagnostics that might contain secret literals.
  RAISE EXCEPTION 'Runtime login initialization did not complete; transaction must be rolled back. Check placeholders, target and profiles privately.';
END $operator$;

COMMIT;
-- Metadata only. Never select passwords, hashes, connection strings or application/user rows.
SELECT json_build_object(
  'nonprivileged_login_count',(SELECT count(*) FROM pg_roles WHERE rolname IN ('coreletter_api_app','coreletter_worker_app')
    AND rolcanlogin AND rolinherit AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls),
  'expected_inherited_profile_memberships',(SELECT count(*) FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.member JOIN pg_roles p ON p.oid=m.roleid
    WHERE (a.rolname='coreletter_api_app' AND p.rolname='coreletter_api_runtime'
      OR a.rolname='coreletter_worker_app' AND p.rolname='coreletter_worker_runtime')
      AND m.inherit_option AND NOT m.set_option AND NOT m.admin_option),
  'runtime_owned_objects',(SELECT count(*) FROM pg_class WHERE relowner IN
    (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_app','coreletter_worker_app'))),
  'api_owner_membership',pg_has_role('coreletter_api_app','coreletter_owner','MEMBER'),
  'worker_owner_membership',pg_has_role('coreletter_worker_app','coreletter_owner','MEMBER'),
  'worker_can_read_members',has_table_privilege('coreletter_worker_app','public."Members"','SELECT'),
  'worker_can_read_keys',has_table_privilege('coreletter_worker_app','public."DataProtectionKeys"','SELECT')
) AS runtime_login_summary;
