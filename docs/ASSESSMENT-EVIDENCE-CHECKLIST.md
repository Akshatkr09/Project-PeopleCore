# PeopleCore assessment evidence checklist

Use this checklist to collect actual evidence during your demo. Do not mark a line complete based on source code alone.

| Assessment | Evidence to capture | Current implementation note |
|---|---|---|
| 01 Frontend | Screenshots/video for employee, HR, manager, attendance, leave, payroll, payslip, review | Core screens exist; performance UI remains a limited workflow surface |
| 02 Backend APIs | Postman runs for success, invalid input, forbidden access, not found | Core auth/employee/attendance/leave/payroll plus performance/onboarding APIs |
| 03 Database | ER diagram, migration output, constraints/indexes, seed data | Prisma schema and migration included |
| 04 Security | Role matrix tests, salary visibility tests, document access tests, audit log evidence | RBAC and salary selection controls exist; full secure document binary storage is not implemented |
| 05 Payroll engine | Decimal rounding, overtime, unpaid leave, sample input/output, pytest report | FastAPI Decimal engine and tests included |
| 06 Analytics | Headcount/attendance/leave/hiring/attrition outputs and tests | Workforce analytics endpoints still require completion |
| 07 Attendance/leave | Overnight shift, timezone, overlap, year-crossing balance, correction tests | Attendance/leave core flows exist; edge-case test coverage must be expanded |
| 08 Integrations | Mock email/calendar, storage adapter, mock bank-file export, retry tests | Not implemented as real provider integrations; do not claim complete |
| 09 Docker | Full stack compose up, health/readiness evidence | Database/cache compose services exist; app containers need full integration |
| 10 Governance | Branch protection screenshot, PR review, migration approval | Repository policy is configured outside source code |
| 11 CI/CD | Passing CI run, security scan, image build, gated deployment | CI workflow exists; production deployment gate/evidence remains |
| 12 Testing | Vitest, pytest, Playwright/RTL, edge-case regression report | API and payroll tests exist; browser/E2E coverage remains |
| 13 API docs | OpenAPI spec validation and Postman run | OpenAPI spec and Postman collection included |
| 14 Secure deployment | HTTPS URL, private DB proof, secret management, encrypted backup/restore evidence | Runbook included; no deployed infrastructure supplied |
| 15 Incident simulation | Reproduction, logs, root cause, fix, regression test, postmortem | Playbook included; run a controlled demo and attach actual logs |

## Evidence folder suggestion
Create `docs/evidence/` and add dated screenshots, sanitized logs, test output, and short screen recordings. Never include `.env`, access tokens, real personal data, or real salary records.
