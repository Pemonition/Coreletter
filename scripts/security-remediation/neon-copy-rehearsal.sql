-- COPY-ONLY REHEARSAL: visually select Neon branch audit-restore-20261203 BEFORE running.
-- Database/user guards below cannot distinguish that copy from production: both may use the same names.
-- No passwords, login roles, user-data queries, psql commands or automatic production application.
-- Keep the final ROLLBACK. Any future COMMIT variant requires a separately reviewed operator action.
BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '2s';

DO $$
BEGIN
  IF current_database() <> 'neondb' OR current_user <> 'neondb_owner' THEN
    RAISE EXCEPTION 'Unexpected rehearsal database or operator; stop without changes';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('coreletter_owner', 'coreletter_api_runtime', 'coreletter_worker_runtime')) THEN
    RAISE EXCEPTION 'Rehearsal roles already exist; stop without changes';
  END IF;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p')
        AND c.relname IN ('Members','MemberInterests','Posts','Saved','Reports','ContentLikes','FeedItems','Stories',
          'StoryAudits','StoryVideoAssets','UsageMonths','UsageReservations','DataProtectionKeys','__EFMigrationsHistory')) <> 14 THEN
    RAISE EXCEPTION 'Expected rehearsal schema missing; stop without changes';
  END IF;
END $$;

CREATE ROLE coreletter_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE coreletter_api_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE coreletter_worker_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT coreletter_owner TO CURRENT_USER WITH INHERIT TRUE, SET TRUE;
GRANT USAGE, CREATE ON SCHEMA public TO coreletter_owner;
-- COPY ONLY: transfer only the 14 application/history tables and their owned sequences.
-- Never REASSIGN OWNED: database ownership and Neon/control-plane objects remain unchanged.
DO $$
DECLARE item record;
BEGIN
  FOR item IN SELECT c.relname, c.relowner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p')
      AND c.relname IN ('Members','MemberInterests','Posts','Saved','Reports','ContentLikes','FeedItems','Stories',
        'StoryAudits','StoryVideoAssets','UsageMonths','UsageReservations','DataProtectionKeys','__EFMigrationsHistory')
  LOOP
    IF item.relowner <> (SELECT oid FROM pg_roles WHERE rolname=current_user) THEN
      RAISE EXCEPTION 'Application table has unexpected owner; stop without persistent changes';
    END IF;
    EXECUTE format('ALTER TABLE public.%I OWNER TO coreletter_owner', item.relname);
  END LOOP;
  FOR item IN SELECT DISTINCT s.oid, s.relowner FROM pg_class s JOIN pg_namespace n ON n.oid=s.relnamespace
    JOIN pg_depend d ON d.objid=s.oid AND d.refclassid='pg_class'::regclass AND d.deptype IN ('a','i')
    JOIN pg_class t ON t.oid=d.refobjid
    WHERE n.nspname='public' AND s.relkind='S'
      AND t.relname IN ('Members','MemberInterests','Posts','Saved','Reports','ContentLikes','FeedItems','Stories',
        'StoryAudits','StoryVideoAssets','UsageMonths','UsageReservations','DataProtectionKeys','__EFMigrationsHistory')
  LOOP
    IF item.relowner <> (SELECT oid FROM pg_roles WHERE rolname='coreletter_owner') THEN
      EXECUTE format('ALTER SEQUENCE %s OWNER TO coreletter_owner', item.oid::regclass);
    END IF;
  END LOOP;
END $$;

GRANT CONNECT ON DATABASE neondb TO coreletter_api_runtime, coreletter_worker_runtime;
GRANT USAGE ON SCHEMA public TO coreletter_api_runtime, coreletter_worker_runtime;

GRANT SELECT ON public."Members", public."MemberInterests", public."Posts", public."Saved", public."Reports",
  public."ContentLikes", public."FeedItems", public."Stories", public."StoryAudits", public."StoryVideoAssets",
  public."UsageMonths", public."UsageReservations", public."DataProtectionKeys" TO coreletter_api_runtime;
GRANT INSERT, UPDATE ON public."Members", public."UsageMonths", public."UsageReservations" TO coreletter_api_runtime;
GRANT INSERT, DELETE ON public."MemberInterests", public."Saved", public."ContentLikes" TO coreletter_api_runtime;
GRANT INSERT, UPDATE, DELETE ON public."Posts" TO coreletter_api_runtime;
GRANT INSERT ON public."Reports", public."StoryAudits", public."DataProtectionKeys" TO coreletter_api_runtime;
DO $$
DECLARE key_sequence text;
BEGIN
  key_sequence := pg_get_serial_sequence('public."DataProtectionKeys"', 'Id');
  IF key_sequence IS NULL THEN RAISE EXCEPTION 'Expected key identity sequence missing'; END IF;
  EXECUTE format('GRANT USAGE ON SEQUENCE %s TO coreletter_api_runtime', key_sequence);
END $$;

GRANT SELECT ON public."FeedItems", public."Stories", public."StoryAudits", public."StoryVideoAssets" TO coreletter_worker_runtime;
GRANT INSERT, UPDATE ON public."FeedItems" TO coreletter_worker_runtime;
GRANT INSERT, UPDATE, DELETE ON public."Stories", public."StoryVideoAssets" TO coreletter_worker_runtime;
GRANT INSERT ON public."StoryAudits" TO coreletter_worker_runtime;
GRANT SELECT ("Topic", "MemberId") ON public."MemberInterests" TO coreletter_worker_runtime;

DO $$
BEGIN
  IF (SELECT count(*) FROM pg_roles WHERE rolname IN ('coreletter_owner','coreletter_api_runtime','coreletter_worker_runtime')
      AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls) <> 3 THEN
    RAISE EXCEPTION 'Rehearsal roles are not nonprivileged NOLOGIN groups';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_auth_members WHERE member IN
      (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_runtime','coreletter_worker_runtime'))) THEN
    RAISE EXCEPTION 'Runtime groups must not inherit or SET other roles';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class WHERE relowner IN
      (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_runtime','coreletter_worker_runtime'))) THEN
    RAISE EXCEPTION 'Runtime groups must not own objects';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p','S')
        AND c.relowner <> (SELECT oid FROM pg_roles WHERE rolname='coreletter_owner')) THEN
    RAISE EXCEPTION 'Expected public object ownership separation was not achieved';
  END IF;
  IF has_schema_privilege('coreletter_api_runtime','public','CREATE')
      OR has_schema_privilege('coreletter_worker_runtime','public','CREATE')
      OR has_database_privilege('coreletter_api_runtime',current_database(),'CREATE')
      OR has_database_privilege('coreletter_worker_runtime',current_database(),'CREATE') THEN
    RAISE EXCEPTION 'PUBLIC or inherited DDL grants defeat runtime isolation';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind IN ('r','p') AND
        (has_table_privilege('coreletter_api_runtime',c.oid,'TRUNCATE') OR has_table_privilege('coreletter_worker_runtime',c.oid,'TRUNCATE'))) THEN
    RAISE EXCEPTION 'PUBLIC or inherited TRUNCATE grants defeat runtime isolation';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND a.attnum>0 AND NOT a.attisdropped
        AND c.relname IN ('Members','DataProtectionKeys','UsageMonths','UsageReservations','__EFMigrationsHistory')
        AND has_column_privilege('coreletter_worker_runtime',c.oid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES')) THEN
    RAISE EXCEPTION 'PUBLIC or inherited auth/key/billing/history column grants defeat Worker isolation';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid='public."MemberInterests"'::regclass
      AND a.attnum>0 AND NOT a.attisdropped AND a.attname NOT IN ('Topic','MemberId')
      AND has_column_privilege('coreletter_worker_runtime',a.attrelid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES')) THEN
    RAISE EXCEPTION 'Unexpected interest-column access defeats Worker isolation';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid='public."__EFMigrationsHistory"'::regclass
      AND a.attnum>0 AND NOT a.attisdropped
      AND has_column_privilege('coreletter_api_runtime',a.attrelid,a.attnum,'SELECT,INSERT,UPDATE,REFERENCES')) THEN
    RAISE EXCEPTION 'Runtime API must not access migration history';
  END IF;
END $$;

SELECT json_build_object(
  'rehearsal_nonlogin_nonprivileged_roles', (SELECT count(*) FROM pg_roles WHERE rolname IN ('coreletter_owner','coreletter_api_runtime','coreletter_worker_runtime') AND NOT rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls),
  'runtime_owned_objects', (SELECT count(*) FROM pg_class WHERE relowner IN (SELECT oid FROM pg_roles WHERE rolname IN ('coreletter_api_runtime','coreletter_worker_runtime'))),
  'owner_public_tables', (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relowner=(SELECT oid FROM pg_roles WHERE rolname='coreletter_owner')),
  'database_owner_unchanged', (SELECT pg_get_userbyid(datdba)=current_user FROM pg_database WHERE datname=current_database()),
  'operator_inherits_application_owner', pg_has_role(current_user,'coreletter_owner','USAGE'),
  'api_can_read_and_insert_keys', has_table_privilege('coreletter_api_runtime','public."DataProtectionKeys"','SELECT') AND has_table_privilege('coreletter_api_runtime','public."DataProtectionKeys"','INSERT'),
  'worker_can_read_interest_topic', has_column_privilege('coreletter_worker_runtime','public."MemberInterests"','Topic','SELECT'),
  'worker_can_read_interest_member_id', has_column_privilege('coreletter_worker_runtime','public."MemberInterests"','MemberId','SELECT'),
  'worker_cannot_read_members', NOT has_table_privilege('coreletter_worker_runtime','public."Members"','SELECT'),
  'worker_cannot_read_keys', NOT has_table_privilege('coreletter_worker_runtime','public."DataProtectionKeys"','SELECT'),
  'default_action_is_rollback', true
) AS rehearsal_summary;

-- DEFAULT SAFETY BOUNDARY: do not change this to COMMIT in the copy rehearsal.
ROLLBACK;
SELECT json_build_object(
  'rehearsal_roles_absent_after_rollback', NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('coreletter_owner','coreletter_api_runtime','coreletter_worker_runtime')),
  'database_owner_restored_to_operator', (SELECT pg_get_userbyid(datdba)=current_user FROM pg_database WHERE datname=current_database())
) AS rollback_summary;
