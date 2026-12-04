import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('audit_diagnostics', ROOT / 'database_security_audit.py')
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

class SafeDiagnosticsTests(unittest.TestCase):
    def test_known_sqlstate_and_fixed_phase_without_client_detail(self):
        failure = subprocess.CompletedProcess([], 3, '', 'psql:metadata.sql:32: ERROR: 42501\n')
        with patch.object(audit.subprocess, 'run', return_value=failure) as run:
            with self.assertRaisesRegex(audit.AuditFailure, r'metadata.*42501'):
                audit.query('psql', 'metadata', {}, '20261203184014_CommunityApproval')
        self.assertIn('--set=VERBOSITY=sqlstate',run.call_args.args[0])

    def test_unknown_or_raw_diagnostic_never_echoed(self):
        for raw in ['ERROR: ABCDE\n', 'FATAL: password=fixture-private-value\n', 'ERROR: 42501 extra-private-detail\n']:
            with self.subTest(raw=raw):
                failure=subprocess.CompletedProcess([], 2, '', raw)
                with patch.object(audit.subprocess,'run',return_value=failure):
                    with self.assertRaises(audit.AuditFailure) as context:
                        audit.query('psql','metadata',{},'20261203184014_CommunityApproval')
                self.assertNotIn('fixture-private-value',str(context.exception))
                self.assertNotIn('ABCDE',str(context.exception))
                self.assertNotIn('extra-private-detail',str(context.exception))
                self.assertIn('metadata',str(context.exception))

if __name__=='__main__':unittest.main()
