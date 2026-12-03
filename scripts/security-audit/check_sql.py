"""Exercise the fixed audit SQL against a new local disposable database only.

No production secret is accepted. Explicit test port/user target the separate local
cluster used in this session, never the machine's default PostgreSQL port.
"""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("audit", ROOT / "database_security_audit.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
psql = shutil.which("psql")
if not psql:
    raise SystemExit("Test PostgreSQL client unavailable")
env = {key: os.environ[key] for key in ("PATH", "SYSTEMROOT", "TEMP", "TMP") if key in os.environ}
env.update(PGHOST="127.0.0.1", PGPORT="55483", PGUSER="security_test", PGDATABASE="postgres",
           PGSSLMODE="disable", PGCONNECT_TIMEOUT="5")
database = "coreletter_audit_fixture_" + uuid.uuid4().hex[:12]


def execute(sql, expect_success=True):
    result = subprocess.run([psql, "-X", "--no-password", "--quiet", "--set=ON_ERROR_STOP=1"],
                            env=env, input=sql, text=True, capture_output=True, timeout=30)
    if (result.returncode == 0) != expect_success:
        raise AssertionError("Local disposable SQL check had an unexpected exit status; raw output suppressed")
    return result


execute(f'CREATE DATABASE "{database}";')
try:
    env["PGDATABASE"] = database
    head = audit.expected_migration_head()
    execute('''
      CREATE TABLE public."Members" ("Id" integer);
      CREATE TABLE public."DataProtectionKeys" ("Id" integer, "Xml" text);
      CREATE TABLE public."__EFMigrationsHistory" ("MigrationId" text);
      INSERT INTO public."DataProtectionKeys" VALUES
        (1, '<key id="fictional"><encryptedSecret>synthetic-only</encryptedSecret></key>'),
        (2, '<key id="fictional"><masterKey>synthetic-only</masterKey></key>'),
        (3, '<revocation>synthetic-only</revocation>');
    ''')
    execute(f'''INSERT INTO public."__EFMigrationsHistory" VALUES ('{head}');''')
    metadata = audit.validate(audit.query(psql, "metadata", env, head), audit.METADATA_SHAPE)
    migrations = audit.validate(audit.query(psql, "migrations", env, head), audit.MIGRATION_SHAPE)
    keys = audit.validate(audit.query(psql, "keyring", env, head), audit.KEYRING_SHAPE)
    assert metadata["transaction_read_only"] is True
    assert metadata["backend_tls"] is False  # Local fixture intentionally has no TLS; never accepted by production runner.
    assert metadata["role"]["superuser"] is True
    assert metadata["schema"]["present_expected_table_count"] == 2
    assert migrations == {"applied_count": 1, "head_matches_repository": True}
    assert keys == {"records": 3, "key_records": 2, "key_records_with_encrypted_secret_marker": 1, "key_records_without_encrypted_secret_marker": 1}
    assert "synthetic-only" not in json.dumps([metadata, migrations, keys])
    execute('BEGIN READ ONLY; INSERT INTO public."DataProtectionKeys" VALUES (4, \'forbidden\');', expect_success=False)
    assert audit.query(psql, "keyring", env, head)["records"] == 3
    print("PASS: fixed aggregate SQL, schema/head detection, encrypted/plain key markers, no XML output, read-only mutation rejection (local disposable PostgreSQL only)")
finally:
    env["PGDATABASE"] = "postgres"
    execute(f'DROP DATABASE "{database}" WITH (FORCE);')
