from pathlib import Path
import unittest

SQL=Path(__file__).resolve().parents[2]/"security-remediation"/"create-runtime-logins.operator.sql"


class RuntimeLoginOperatorBoundaryTests(unittest.TestCase):
    def test_only_placeholders_are_committed_and_validation_precedes_create(self):
        text=SQL.read_text(encoding="utf-8")
        marker="REPLACE_WITH_32_RANDOM_ALPHANUMERIC_CHARACTERS"
        self.assertIn(f"api_password text := '{marker}'",text)
        self.assertIn(f"worker_password text := '{marker}'",text)
        self.assertIn("^[A-Za-z0-9]{32,128}$",text)
        self.assertIn("api_password=worker_password",text)
        self.assertLess(text.index("api_password=placeholder"),text.index("EXECUTE format('CREATE ROLE"))
        self.assertIn("WITH ADMIN FALSE, INHERIT TRUE, SET FALSE",text)
        self.assertIn("EXCEPTION WHEN OTHERS",text)
        self.assertNotRegex(text,r"(?m)^\s*\\")
        self.assertNotRegex(text,r"(?im)^\s*ALTER ROLE")
        final_select=text.split("COMMIT;",1)[1]
        self.assertNotIn("api_password",final_select)
        self.assertNotIn("worker_password",final_select)
