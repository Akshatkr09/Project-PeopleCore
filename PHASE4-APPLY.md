# PeopleCore Phase 4 — Submission & Operations Pack

Overlay on the repository root. Includes an OpenAPI 3.1 specification, assessment evidence checklist, deployment/backup/restore runbook, and expanded CI quality gates including Docker Compose validation/build.

## Apply
```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\PeopleCore-Phase4-Submission-Operations.zip" -DestinationPath . -Force
```

Then validate locally with `npm run build`, `npm test`, and `cd services/payroll; python -m pytest -q`. The backup example is for local demonstration and is not encrypted; follow the runbook's production encryption requirements. The Compose file now includes API, web, and payroll containers in addition to PostgreSQL/Redis. Run `docker compose config` before `docker compose up -d --build`. Existing local DB/Redis ports and named volumes are preserved. No cloud deployment is performed by this ZIP.
