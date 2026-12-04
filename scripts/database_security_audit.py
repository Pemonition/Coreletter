"""Read-only, aggregate-only audit using the existing Worker database credential.

Never logs database/client diagnostics, URLs, principal names, rows or key XML.
This is a fixed reviewed query runner, not a general-purpose SQL endpoint.
"""
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
SQL_DIR = ROOT / "scripts" / "security-audit"


class AuditFailure(Exception):
    pass


def connection_environment(url):
    try:
        if any(character in url for character in "\r\n\0"):
            raise ValueError()
        parsed = urlsplit(url)
        query = parse_qs(parsed.query, keep_blank_values=True, strict_parsing=True)
        if (parsed.scheme not in {"postgres", "postgresql"} or not parsed.hostname
                or not parsed.username or not parsed.password or not parsed.path.strip("/")
                or parsed.fragment or any(key not in {"sslmode", "channel_binding"} for key in query)
                or any(len(values) != 1 for values in query.values())):
            raise ValueError()
        mode = query.get("sslmode", ["require"])[0]
        channel = query.get("channel_binding", ["prefer"])[0]
        if mode not in {"require", "verify-ca", "verify-full"} or channel not in {"prefer", "require", "disable"}:
            raise ValueError()
        port = 5432 if parsed.port is None else parsed.port
        if not 1 <= port <= 65535:
            raise ValueError()
        values = [parsed.hostname, unquote(parsed.username), unquote(parsed.password), unquote(parsed.path[1:])]
        if any(any(character in value for character in "\r\n\0") for value in values):
            raise ValueError()
    except (ValueError, TypeError, AttributeError):
        raise AuditFailure("Database credential format is unsupported; no connection attempted.") from None
    # Do not inherit PGHOSTADDR/PGSERVICE/PSQLRC or URI options that could override safety settings.
    env = {key: os.environ[key] for key in ("PATH", "HOME", "SYSTEMROOT", "TEMP", "TMP") if key in os.environ}
    env.update(PGHOST=values[0], PGPORT=str(port), PGUSER=values[1], PGPASSWORD=values[2],
               PGDATABASE=values[3], PGSSLMODE="verify-full", PGSSLROOTCERT="system", PGCHANNELBINDING=channel,
               PGCONNECT_TIMEOUT="15", PGAPPNAME="coreletter-security-audit",
               PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=10000 -c lock_timeout=2000")
    return env


def expected_migration_head():
    files = [path for path in (ROOT / "backend" / "RadarPlural.Api" / "Migrations").glob("*.cs")
             if re.match(r"[0-9]{14}_", path.stem) and not path.name.endswith(".Designer.cs")]
    if any(not re.fullmatch(r"[0-9]{14}_[A-Za-z0-9_]+", path.stem) for path in files):
        raise AuditFailure("Repository migration filename requires review; audit not run.")
    migrations = [path.stem for path in files]
    if not migrations:
        raise AuditFailure("Repository migration head unavailable.")
    return max(migrations)


def query(psql, name, env, expected_head):
    if name not in {"metadata", "migrations", "keyring"}:
        raise AuditFailure("Unapproved audit query.")
    command = [psql, "-X", "--no-password", "--quiet", "--tuples-only", "--no-align",
               "--set=ON_ERROR_STOP=1", "--set=VERBOSITY=sqlstate", f"--set=expected_head={expected_head}",
               "--file", str(SQL_DIR / f"{name}.sql")]
    try:
        result = subprocess.run(command, env=env, capture_output=True, text=True, timeout=45, check=False)
        if result.returncode != 0:
            # psql sqlstate verbosity omits server text. Emit only recognized fixed codes.
            allowed = {"42501", "42703", "42P01", "42883", "42601", "25001", "25006",
                       "28000", "28P01", "08006", "08001", "57014", "53300", "0A000", "40001"}
            match = re.search(r"(?:ERROR|FATAL):\s*([0-9A-Z]{5})\s*$", result.stderr, re.MULTILINE)
            code = match.group(1) if match and match.group(1) in allowed else "unclassified"
            raise AuditFailure(f"Database audit {name} query failed ({code}); raw client diagnostics suppressed.")
        return json.loads(result.stdout)
    except (OSError, subprocess.TimeoutExpired, json.JSONDecodeError):
        raise AuditFailure("Database audit unavailable; raw client diagnostics suppressed.") from None


METADATA_SHAPE = {
    "transaction_read_only": bool, "backend_tls": (bool, type(None)),
    "role": {name: bool for name in ("superuser", "create_role", "create_database", "bypass_rls", "replication", "can_login")},
    "grants": {**{name: int for name in ("public_tables", "owned_public_tables", "select_tables", "insert_tables", "update_tables", "delete_tables", "truncate_tables")}, "schema_create": bool, "database_create": bool},
    "schema": {"expected_table_count": int, "present_expected_table_count": int, "migration_table_present": bool, "key_table_present": bool},
}
MIGRATION_SHAPE = {"applied_count": int, "head_matches_repository": bool}
KEYRING_SHAPE = {name: int for name in ("records", "key_records", "key_records_with_encrypted_secret_marker", "key_records_without_encrypted_secret_marker")}


def validate(value, shape):
    """Reject unknown keys, strings, negative counts, and booleans disguised as counts."""
    if isinstance(shape, dict):
        if not isinstance(value, dict) or value.keys() != shape.keys():
            raise AuditFailure("Unexpected audit result; output suppressed.")
        return {key: validate(value[key], expected) for key, expected in shape.items()}
    allowed = shape if isinstance(shape, tuple) else (shape,)
    if type(value) not in allowed or type(value) is int and value < 0:
        raise AuditFailure("Unexpected audit result; output suppressed.")
    return value


def collect(url, psql):
    env = connection_environment(url)
    source_mode = parse_qs(urlsplit(url).query).get("sslmode", [None])[0]
    head = expected_migration_head()
    metadata = validate(query(psql, "metadata", env, head), METADATA_SHAPE)
    if not metadata["transaction_read_only"]:
        raise AuditFailure("Read-only transaction was not confirmed; no further queries run.")
    unavailable = []
    migrations, keys = None, None
    if metadata["schema"]["migration_table_present"]:
        try:
            migrations = validate(query(psql, "migrations", env, head), MIGRATION_SHAPE)
        except AuditFailure:
            unavailable.append("migration_history")
    if metadata["schema"]["key_table_present"]:
        try:
            keys = validate(query(psql, "keyring", env, head), KEYRING_SHAPE)
        except AuditFailure:
            unavailable.append("keyring")
    concerns = []
    if source_mode != "verify-full":
        concerns.append("source_uri_hostname_validation_not_configured")
    if metadata["backend_tls"] is not True:
        concerns.append("backend_tls_not_confirmed")
    if any(metadata["role"][flag] for flag in ("superuser", "create_role", "create_database", "bypass_rls", "replication")):
        concerns.append("worker_role_has_elevated_flags")
    if metadata["grants"]["owned_public_tables"] or metadata["grants"]["schema_create"] or metadata["grants"]["database_create"] or metadata["grants"]["truncate_tables"]:
        concerns.append("worker_role_has_ddl_or_truncate_authority")
    if metadata["schema"]["expected_table_count"] != metadata["schema"]["present_expected_table_count"] or migrations is None or not migrations["head_matches_repository"]:
        concerns.append("schema_or_migration_head_mismatch")
    if keys is None or keys["key_records"] == 0 or keys["key_records_without_encrypted_secret_marker"]:
        concerns.append("keyring_external_protection_not_confirmed")
    return {
        "scope": "existing_worker_credential_only",
        "observed_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "client_tls_mode": env["PGSSLMODE"],
        "client_trust_roots": "system",
        "client_hostname_validation_configured": env["PGSSLMODE"] == "verify-full",
        "source_uri_sslmode": source_mode,
        "metadata": metadata, "migrations": migrations, "keyring": keys,
        "unavailable_checks": unavailable,
        "requires_review": concerns,
        "backup_restore_verified": False,
    }


def main():
    try:
        url = os.environ.get("INGESTAO_DATABASE_URL", "")
        if not url:
            raise AuditFailure("Existing Worker database secret is unavailable; audit not run.")
        psql = shutil.which("psql")
        if not psql:
            raise AuditFailure("PostgreSQL client is unavailable; audit not run.")
        report = collect(url, psql)
        rendered = json.dumps(report, indent=2, ensure_ascii=True)
        print(rendered)
        summary = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary:
            with open(summary, "a", encoding="utf-8") as stream:
                stream.write("## Read-only Worker database security audit\n\n```json\n" + rendered + "\n```\n\n")
                stream.write("Aggregates only. This does not verify the API credential, provider account controls, external key protection strength, or backup restoration.\n")
        return 1 if report["requires_review"] else 0
    except AuditFailure as error:
        print(str(error), file=sys.stderr)
        return 2
    except Exception:
        print("Audit could not complete; details suppressed to protect credentials.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
