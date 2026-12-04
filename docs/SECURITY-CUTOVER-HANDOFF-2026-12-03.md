# Security cutover — operator handoff, 2026-12-03

## Verified and published

- API is live on Render deployment `dep-dc8vvdafngtc739d6uvg`, source `dda5b60`, triggered by the environment update. Render reported succeeded/Live.
- Hugo reports the old API connection was saved locally with Windows DPAPI before replacement. The agent did not inspect the real credentials.
- API configuration was prepared with `Database__MigrateOnStartup=false`; future migrations require a separate owner/operator step before deployment. Never restore administrative credentials to ordinary runtime for convenience.
- Production role metadata verified both restricted LOGIN identities, their two intended inherited profiles, no owned objects/owner membership/schema CREATE. Worker cannot read Members or DataProtectionKeys, but can read the two required interest-demand columns.
- Hugo reports both local Npgsql 10 authentication/VerifyFull/permission checks passed.
- After the Render cutover, the public read-only browser smoke passed (feed, Esportes, plan, protected routes, favicon, readiness). Neon observed two backend connections as `coreletter_api_app`.
- GitHub metadata confirms `INGESTAO_DATABASE_URL` was updated. Worker run [47232346460](https://github.com/Pemonition/Coreletter/actions/runs/47232346460) completed collection successfully with the new secret; the full run subsequently completed successfully: 4/4 MP4 saved, zero failures.

## Audit failure remains unresolved

Read-only audit [47232340067](https://github.com/Pemonition/Coreletter/actions/runs/47232340067) exited **2**: `Database audit query failed; raw client diagnostics suppressed.` This is a query/connection diagnostic failure, not a clean audit or merely an expected missing migration/keyring report. Collection success does not resolve this separate psql audit failure.

An attempted readonly reproduction via SET LOCAL ROLE from the Neon editor was denied (42501); ROLLBACK was completed and the editor returned to Run. No memberships were added to bypass the denial. Investigate using an isolated restricted-role fixture or a narrowly sanitized SQLSTATE diagnostic. Never print raw psql errors, connection URLs, key XML or principal data. Keep keyring/history unavailable to the Worker.

## Remaining steps for issue #82

1. Check the Worker run above, including video outcome and permission-related failures; do not retry blindly or increase grants to make an audit pass.
2. Diagnose the read-only audit failure and record the actual restricted-role findings separately from owner-only keyring/history checks.
3. Provision the Data Protection certificate with Hugo's manual secret entry. No production certificate has been configured and no session keys have been revoked. Existing startup warning remains accurate.
4. Hugo offered the attached USB for recovery. Windows inventory observed drive D: as removable FAT32 (~8 GB). Reconfirm identity before any write. No formatting/deletion is authorized or necessary. Store only an encrypted PFX in a dedicated new folder, keep its recovery password separately, and prove recovery before revoking keys.
5. Follow CHAVES-DATA-PROTECTION.md and ROTACAO-CHAVES-SESSAO.md: approved maintenance window, prevent concurrent key writers, use the explicit CLI, preserve legacy rows, restart all replicas and verify old/new sessions. Do not use the rotation CLI as a permanent Render start command.
6. Historical Neon recovery was rehearsed; an independent protected backup/recovery policy still needs agreement. Do not close #82 based on code presence, successful runtime login or this handoff alone.

## Local operator tools

Downloads contains user-run helpers for runtime credentials, read-only Npgsql checks, copying runtime URIs and DPAPI rollback storage. They are not a general password manager or portable backup. Never commit their operational XML/PFX files. ClearClipboard now replaces current contents with harmless text for PowerShell 5 compatibility; Windows clipboard history/sync requires separate user attention.

This PR documents operations only. It changes no application code, permissions, credentials, workflows, certificates or session keys and needs no new application rollout.

## Narrow audit diagnostics

The runner requests psql VERBOSITY=sqlstate and emits only a fixed query phase and a recognized SQLSTATE allowlist. Unknown/raw client diagnostics remain suppressed; no credentials, query rows or key XML are added to logs. See [PostgreSQL 17 psql](https://www.postgresql.org/docs/17/app-psql.html). This diagnoses the outstanding error without widening Worker access.
