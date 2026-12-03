from pathlib import Path
import unittest

SQL = Path(__file__).resolve().parents[2] / "security-remediation" / "neon-copy-rehearsal.sql"


class NeonCopyRehearsalBoundaryTests(unittest.TestCase):
    def test_editor_sql_has_rollback_target_guards_and_no_password_or_psql_commands(self):
        text = SQL.read_text(encoding="utf-8")
        self.assertNotRegex(text, r"(?m)^\s*\\")
        self.assertNotRegex(text, r"(?im)^\s*COMMIT\s*;")
        self.assertNotRegex(text, r"(?im)^\s*REASSIGN OWNED")
        self.assertIn("ROLLBACK;", text)
        self.assertIn("current_database() <> 'neondb' OR current_user <> 'neondb_owner'", text)
        self.assertIn("Rehearsal roles already exist", text)
        self.assertIn("rehearsal_roles_absent_after_rollback", text)
        self.assertIn("database_owner_unchanged", text)
        self.assertIn("audit-restore-20261203", text)
        self.assertEqual(text.count("CREATE ROLE "), 3)
        self.assertEqual(text.count("NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS"), 3)
        self.assertNotRegex(text, r"(?im)^\s*(CREATE|ALTER) ROLE[^;]*\bPASSWORD\b")
