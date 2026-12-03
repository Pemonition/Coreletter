import contextlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("audit", ROOT / "database_security_audit.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
URL = "postgresql://fixture:disposable-only-password@example.invalid/fixture?sslmode=verify-full"


def metadata():
    return {
        "transaction_read_only": True, "backend_tls": True,
        "role": {"superuser": False, "create_role": False, "create_database": False, "bypass_rls": False, "replication": False, "can_login": True},
        "grants": {"public_tables": 14, "owned_public_tables": 0, "select_tables": 8, "insert_tables": 4, "update_tables": 4, "delete_tables": 2, "truncate_tables": 0, "schema_create": False, "database_create": False},
        "schema": {"expected_table_count": 13, "present_expected_table_count": 13, "migration_table_present": True, "key_table_present": True},
    }


MIGRATIONS = {"applied_count": 10, "head_matches_repository": True}
KEYS = {"records": 1, "key_records": 1, "key_records_with_encrypted_secret_marker": 1, "key_records_without_encrypted_secret_marker": 0}


class ConnectionSafetyTests(unittest.TestCase):
    def test_secret_never_appears_in_process_arguments_and_no_ambient_pg_settings_inherit(self):
        with patch.dict(audit.os.environ, {"PGHOSTADDR": "unexpected", "PGSERVICE": "unexpected", "PSQLRC": "unexpected"}):
            env = audit.connection_environment(URL)
        self.assertEqual(env["PGSSLMODE"], "verify-full")
        self.assertEqual(env["PGSSLROOTCERT"], "system")
        self.assertIn("default_transaction_read_only=on", env["PGOPTIONS"])
        self.assertFalse(set(env) & {"PGHOSTADDR", "PGSERVICE", "PSQLRC"})
        result = subprocess.CompletedProcess([], 0, stdout='{"count": 1}', stderr="")
        with patch.object(audit.subprocess, "run", return_value=result) as run:
            audit.query("psql", "metadata", env, "20261202180000_CurtidasConteudo")
        command = run.call_args.args[0]
        self.assertNotIn("disposable-only-password", str(command))
        self.assertNotIn("postgresql://", str(command))
        self.assertIn("-X", command)
        self.assertIn("--no-password", command)
        self.assertIn("--set=ON_ERROR_STOP=1", command)

    def test_uri_cannot_weaken_auditor_hostname_or_system_ca_verification(self):
        for value in [URL, URL.replace("verify-full", "require"), URL.replace("verify-full", "verify-ca"), URL.split("?")[0]]:
            with self.subTest(value=value):
                with patch.dict(audit.os.environ, {"PGSSLMODE": "disable", "PGSSLROOTCERT": "unexpected", "SSL_CERT_FILE": "unexpected", "SSL_CERT_DIR": "unexpected"}):
                    env = audit.connection_environment(value)
                self.assertEqual(env["PGSSLMODE"], "verify-full")
                self.assertEqual(env["PGSSLROOTCERT"], "system")
                self.assertNotIn("SSL_CERT_FILE", env)
                self.assertNotIn("SSL_CERT_DIR", env)

    def test_rejects_plaintext_weak_tls_and_uri_option_bypasses(self):
        for value in ["", "Host=example.invalid;Password=secret", URL + "&options=-c%20default_transaction_read_only%3Doff", URL.replace("verify-full", "disable"), URL.replace("verify-full", "prefer"), URL + "&sslmode=disable", URL + "&hostaddr=127.0.0.1"]:
            with self.subTest(value=value):
                with self.assertRaises(audit.AuditFailure):
                    audit.connection_environment(value)

    def test_client_error_and_timeout_never_echo_credentials_or_raw_diagnostics(self):
        for behavior in [subprocess.CompletedProcess([], 1, stdout=URL, stderr=URL), subprocess.TimeoutExpired(["psql"], 1, output=URL, stderr=URL)]:
            with self.subTest(behavior=type(behavior).__name__):
                kwargs = {"side_effect": behavior} if isinstance(behavior, Exception) else {"return_value": behavior}
                with patch.object(audit.subprocess, "run", **kwargs):
                    with self.assertRaises(audit.AuditFailure) as caught:
                        audit.query("psql", "metadata", {}, "head")
                self.assertNotIn(URL, str(caught.exception))
                self.assertIn("suppressed", str(caught.exception))


class ResultSafetyTests(unittest.TestCase):
    def test_output_schema_rejects_strings_unknown_keys_negative_counts_and_bool_counts(self):
        mutations = [lambda m: m.update(database_url=URL), lambda m: m["role"].update(superuser=URL), lambda m: m["grants"].update(public_tables=-1), lambda m: m["grants"].update(public_tables=True)]
        for mutate in mutations:
            value = metadata()
            mutate(value)
            with self.assertRaises(audit.AuditFailure):
                audit.validate(value, audit.METADATA_SHAPE)

    def test_unknown_tls_is_preserved_as_unknown(self):
        value = metadata()
        value["backend_tls"] = None
        validated = audit.validate(value, audit.METADATA_SHAPE)
        self.assertIsNone(validated["backend_tls"])

    def test_failed_readonly_confirmation_stops_before_any_key_or_migration_query(self):
        value = metadata()
        value["transaction_read_only"] = False
        with patch.object(audit, "query", return_value=value) as query:
            with self.assertRaises(audit.AuditFailure):
                audit.collect(URL, "psql")
        self.assertEqual(query.call_count, 1)

    def test_observations_have_no_backup_or_api_credential_claim(self):
        with patch.object(audit, "query", side_effect=[metadata(), MIGRATIONS, KEYS]):
            report = audit.collect(URL, "psql")
        rendered = json.dumps(report)
        self.assertEqual(report["scope"], "existing_worker_credential_only")
        self.assertFalse(report["backup_restore_verified"])
        self.assertNotIn("disposable-only-password", rendered)
        self.assertNotIn("example.invalid", rendered)
        self.assertEqual(report["requires_review"], [])

    def test_elevated_role_and_unprotected_keys_are_findings_not_silent_success(self):
        value = metadata()
        value["role"]["bypass_rls"] = True
        keys = {**KEYS, "key_records_without_encrypted_secret_marker": 1}
        with patch.object(audit, "query", side_effect=[value, MIGRATIONS, keys]):
            report = audit.collect(URL, "psql")
        self.assertIn("worker_role_has_elevated_flags", report["requires_review"])
        self.assertIn("keyring_external_protection_not_confirmed", report["requires_review"])

    def test_missing_tables_do_not_trigger_unsafe_queries_or_claim_zero_records(self):
        value = metadata()
        value["schema"].update(migration_table_present=False, key_table_present=False, present_expected_table_count=0)
        with patch.object(audit, "query", return_value=value) as query:
            report = audit.collect(URL, "psql")
        self.assertEqual(query.call_count, 1)
        self.assertIsNone(report["keyring"])
        self.assertIsNone(report["migrations"])
        self.assertIn("schema_or_migration_head_mismatch", report["requires_review"])

    def test_denied_key_read_is_unknown_with_findings_while_safe_metadata_is_preserved(self):
        with patch.object(audit, "query", side_effect=[metadata(), MIGRATIONS, audit.AuditFailure("suppressed")]):
            report = audit.collect(URL, "psql")
        self.assertIsNone(report["keyring"])
        self.assertEqual(report["unavailable_checks"], ["keyring"])
        self.assertTrue(report["metadata"]["transaction_read_only"])
        self.assertIn("keyring_external_protection_not_confirmed", report["requires_review"])

    def test_entrypoint_suppresses_even_unexpected_exception_details(self):
        output, errors = io.StringIO(), io.StringIO()
        with patch.dict(audit.os.environ, {"INGESTAO_DATABASE_URL": URL}), patch.object(audit.shutil, "which", return_value="psql"), patch.object(audit, "collect", side_effect=RuntimeError(URL)), contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
            self.assertEqual(audit.main(), 2)
        self.assertNotIn(URL, output.getvalue() + errors.getvalue())

    def test_entrypoint_fails_on_findings_instead_of_silent_green(self):
        report = {"requires_review": ["worker_role_has_elevated_flags"]}
        output = io.StringIO()
        with patch.dict(audit.os.environ, {"INGESTAO_DATABASE_URL": URL, "GITHUB_STEP_SUMMARY": ""}), patch.object(audit.shutil, "which", return_value="psql"), patch.object(audit, "collect", return_value=report), contextlib.redirect_stdout(output):
            self.assertEqual(audit.main(), 1)
        self.assertIn("worker_role_has_elevated_flags", output.getvalue())


class SqlBoundaryTests(unittest.TestCase):
    def test_each_query_explicitly_uses_readonly_transaction_and_rollback(self):
        for file in audit.SQL_DIR.glob("*.sql"):
            text = file.read_text(encoding="utf-8")
            self.assertTrue(text.startswith("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;"))
            self.assertTrue(text.rstrip().endswith("ROLLBACK;"))
            self.assertIn("SET LOCAL statement_timeout", text)
            self.assertNotRegex(text, r"(?i)\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE|COPY|pg_read_file|dblink)\s")
        keys = (audit.SQL_DIR / "keyring.sql").read_text(encoding="utf-8")
        self.assertIn("count(*) FILTER", keys)
        self.assertNotIn('SELECT "Xml"', keys)
        self.assertNotIn('SELECT *', keys)

    def test_workflow_cannot_receive_secret_on_pr_or_nonmain_branch(self):
        workflow = (audit.ROOT / ".github" / "workflows" / "security-audit.yml").read_text(encoding="utf-8")
        self.assertIn("workflow_dispatch:", workflow)
        self.assertIn("if: github.ref == 'refs/heads/main'", workflow)
        self.assertIn("persist-credentials: false", workflow)
        self.assertNotIn("pull_request", workflow)
        self.assertNotIn("continue-on-error", workflow)
        self.assertNotIn("upload-artifact", workflow)


if __name__ == "__main__":
    unittest.main()
