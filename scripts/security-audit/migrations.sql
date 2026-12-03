BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '2s';
SELECT json_build_object(
  'applied_count', count(*),
  'head_matches_repository', coalesce(max("MigrationId") = :'expected_head', false)
) FROM public."__EFMigrationsHistory";
ROLLBACK;
