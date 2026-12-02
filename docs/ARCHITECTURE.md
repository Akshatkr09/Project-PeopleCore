# PeopleCore architecture

```mermaid
flowchart LR
  Browser[Next.js App Router] -->|REST /api/v1| API[Express business API]
  API --> DB[(PostgreSQL system of record)]
  API -->|bounded payroll calculation| PY[FastAPI payroll engine]
  API --> REDIS[(Redis jobs/cache)]
  API --> AUD[Audit log tables]
  WEB[Workers - planned service] --> REDIS
```

## Ownership
- PostgreSQL is the single source of truth for employee, organization, attendance, leave, compensation, payroll, performance, document metadata, and audit records.
- Express owns business authorization, validation, transactions, workflow state transitions, audit writes, and persistence.
- FastAPI is a stateless calculation/analytics service. It receives only the salary inputs needed for a calculation and does not own employee records.
- Redis is for queue/cache state only, never authoritative HR or payroll data.
- Next.js is a presentation client; it is not a security boundary.

## Security boundaries
- Access token claims are revalidated against active user state and a token version to support revocation.
- Roles are checked at API routes. Self-service handlers derive employee identity from the authenticated principal, not a user-supplied employee ID.
- Salary profile fields are not included in the employee directory projections. Payslip access has explicit owner, manager and privileged-role checks.
- Audit events are written for key employee, attendance, leave and payroll changes.
- Production secrets must be injected through a secret manager/environment and never committed.

## Payroll correctness
- Python `Decimal` is used for all money calculations; rounding mode is explicit and configurable.
- The payroll calculation endpoint is deterministic and returns a calculation hash.
- Payroll persistence is transactional; database uniqueness on `(payrollPeriodId, employeeId)` prevents duplicate payslip rows.
- Payroll periods move through explicit states. Approved or finalized periods cannot be recalculated.
- Do not use this demo engine to make real salary payments. It creates synthetic calculation records only.

## Known gaps in this foundation build
- Worker lifecycle, recurring scheduled jobs, recovery dashboard, and Redis-backed BullMQ queue have not yet been wired to the application.
- Email/calendar, object storage, signed downloads, and mock bank-file export adapters are not yet implemented.
- Department CRUD, shift assignment workflows, leave cancellation/recall, balance accrual automation, and performance review workflow endpoints need completion.
- The web views for performance, documents, and organization currently communicate their foundation/placeholder status.
- Production-grade refresh token device/session management, MFA, password reset, and cookie-based session storage are not yet implemented; do not describe this as production-ready authentication.
- The current payroll integration uses a synchronous internal HTTP call. A queued, resumable payroll calculation with durable failure recovery remains a follow-up assessment item.
