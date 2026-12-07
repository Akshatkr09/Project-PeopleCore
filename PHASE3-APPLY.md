# PeopleCore Phase 3 — HR Workflows

Overlay this ZIP on the project root. It adds server-side Performance Review and Onboarding workflows with role/resource checks, validation, state transitions and audit events.

## Apply
```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\PeopleCore-Phase3-HR-Workflows.zip" -DestinationPath . -Force
npm run build
npm test
```

Performance: `GET/POST /api/v1/performance`, `PATCH /api/v1/performance/:id`. Reviewer creates/submits a draft; subject employee can acknowledge a submitted review.
Onboarding: `GET /api/v1/onboarding/:employeeId`, `PUT /api/v1/onboarding/:employeeId` (HR/Admin only). The tasks array is persisted as JSON and status is derived server-side.

This phase does not pretend to provide binary document storage or an external email/calendar integration; those require provider credentials or a real storage adapter.
