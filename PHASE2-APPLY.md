# PeopleCore Phase 2 — Build Fix Pack

Overlay patch for the existing `C:\PeopleCore` project. Extract into the project root and allow overwrite.

Included: Express 4-compatible type definitions, duplicate leave idempotency variable fix, explicit payroll status/role checks, and validated route IDs. Existing leave overlap/idempotency, payroll lock, and authorization behavior are preserved.

## Apply in PowerShell from C:\PeopleCore
```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\PeopleCore-Phase2-Build-Fix.zip" -DestinationPath . -Force
npm install
npm run build
```
Do not run `docker compose down -v`; it deletes the local database volume. This patch does not change `.env`, ports, or database data.
