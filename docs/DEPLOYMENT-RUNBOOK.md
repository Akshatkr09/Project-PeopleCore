# PeopleCore deployment and operations runbook

> This is a deployment blueprint for the learning project. No cloud deployment, domain, TLS certificate, production secret store, or external backup target is provisioned by this repository. Do not claim a live production deployment until these steps have been completed and evidenced.
>
> For a free, demo-grade live deployment (Vercel + Render + Neon), see [DEPLOY-FREE.md](DEPLOY-FREE.md). That guide is for demonstration only and does not satisfy the production requirements below.

## Environments and secrets
- Keep `.env` out of Git. Use separate secret sets for local, staging, and production.
- Generate independent JWT access/refresh secrets (32+ random bytes) per environment.
- Production database must be private-network only; never publish PostgreSQL or Redis ports.
- Use a managed secret store or host-level secret injection. Do not put secrets in image layers or CI logs.
- Set `WEB_URL`, `NEXT_PUBLIC_API_URL`, `DATABASE_URL`, `REDIS_URL`, and `PAYROLL_SERVICE_URL` to environment-specific addresses.

## Release checklist
1. Review and merge through a protected branch; require a second reviewer for payroll/schema changes.
2. Run API, web, and Python tests plus dependency/security scans.
3. Build immutable images and record their digests.
4. Take a database backup and verify the backup checksum before migration.
5. Run Prisma migrations as a one-off release task, not at every API startup.
6. Deploy API, web, and Python payroll service behind a TLS reverse proxy.
7. Verify `/health`, `/ready`, web login, one leave workflow, and a synthetic payroll calculation.
8. Monitor structured API error logs, database capacity, Redis health, and failed jobs.
9. Record release ID, migration ID, test evidence, rollback owner, and incident contact.

## PostgreSQL backup (local demonstration)
From the repository root with Docker Compose running:
```powershell
New-Item -ItemType Directory -Force .\backups | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
docker compose exec -T postgres pg_dump -U peoplecore -d peoplecore -Fc | Set-Content -Encoding Byte ".\backups\peoplecore-$stamp.dump"
Get-FileHash ".\backups\peoplecore-$stamp.dump" -Algorithm SHA256
```
Store the dump and checksum in a protected location. For production, encrypt backups before off-host transfer and define retention/access policy. The local demo command above is not encrypted.

## Restore verification (use a disposable database only)
Do not restore over a live database. Create a separate test database, restore the dump there, then verify schema and row counts. Record restore duration and checksum. A backup is not considered verified until a restore test succeeds.

## Incident playbook
- **Incorrect pay totals:** freeze approval, retain period/rules/calculation hash, compare inputs and Python engine output, correct the rule, rerun regression tests, recalculate only while period is unlocked.
- **Duplicate payroll:** inspect unique `(payrollPeriodId, employeeId)` constraint and idempotency key; do not delete evidence before preserving logs.
- **Attendance discrepancy:** inspect work date, timezone, shift, correction reason, and audit trail.
- **Unauthorized salary access:** revoke sessions/token versions, preserve audit logs, verify role and resource checks, rotate secrets if exposure is suspected.
- **Failed background job:** inspect retry count and idempotency scope; replay only after confirming the operation is safe to retry.

## Known operational limits
The current project has no production cloud deployment, real email/calendar provider, real bank/payment integration, encrypted offsite backup automation, or persistent failed-job recovery UI. The handbook explicitly requires these to be evidenced rather than described as completed.
