from pathlib import Path
import unittest

SQL = Path(__file__).resolve().parents[2] / "security-remediation" / "runtime-grants.sql"


class RuntimeTemplateBoundaryTests(unittest.TestCase):
    def test_guard_and_owner_separation_are_required_before_grants(self):
        text = SQL.read_text(encoding="utf-8")
        for guard in ["I_REVIEWED_ROLE_SEPARATION", "NOT rolcanlogin", "NOT rolcreatedb", "NOT rolcreaterole", "NOT rolreplication", "NOT rolbypassrls", "pg_auth_members", "role_preconditions", "grant_postconditions", "ROLLBACK;"]:
            self.assertIn(guard, text)
        self.assertLess(text.index("role_preconditions"), text.index("REVOKE ALL PRIVILEGES"))
        self.assertNotRegex(text, r"(?im)^\s*(CREATE ROLE|ALTER ROLE|REASSIGN OWNED|ALTER TABLE.*OWNER TO|GRANT.*TO PUBLIC)")

    def test_worker_has_only_required_interest_columns_and_no_auth_billing_grants(self):
        text = SQL.read_text(encoding="utf-8")
        worker = text.split("-- Worker:")[1].split("-- PUBLIC/")[0]
        self.assertIn('GRANT SELECT ("Topic", "MemberId") ON public."MemberInterests"', worker)
        for table in ['public."Members"', 'public."DataProtectionKeys"', 'public."UsageMonths"', 'public."UsageReservations"', 'public."__EFMigrationsHistory"']:
            self.assertNotIn(table, worker)


if __name__ == "__main__":
    unittest.main()
