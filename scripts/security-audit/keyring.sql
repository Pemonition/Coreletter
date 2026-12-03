BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '2s';
-- Only counts leave PostgreSQL. XML/key values are never selected into client output.
SELECT json_build_object(
  'records', count(*),
  'key_records', count(*) FILTER (WHERE "Xml" ~ '<([[:alnum:]_-]+:)?key([[:space:]>])'),
  'key_records_with_encrypted_secret_marker', count(*) FILTER (
    WHERE "Xml" ~ '<([[:alnum:]_-]+:)?key([[:space:]>])'
      AND "Xml" ~ '<([[:alnum:]_-]+:)?encryptedSecret([[:space:]>])'),
  'key_records_without_encrypted_secret_marker', count(*) FILTER (
    WHERE "Xml" ~ '<([[:alnum:]_-]+:)?key([[:space:]>])'
      AND "Xml" !~ '<([[:alnum:]_-]+:)?encryptedSecret([[:space:]>])')
) FROM public."DataProtectionKeys";
ROLLBACK;
