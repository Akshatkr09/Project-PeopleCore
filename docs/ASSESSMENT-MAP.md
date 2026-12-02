# PeopleCore assessment mapping (15 required assessments)

| # | Assessment | Current foundation | Remaining work |
|---|---|---|---|
| 01 | HRMS frontend | Dashboard, employee directory/create, attendance, leave request/review, payroll screens | Complete self-service navigation, payslip UI, onboarding, performance, responsive E2E evidence |
| 02 | Backend APIs | Auth, employee, attendance, leave, payroll, audit routes | Departments, shifts, onboarding/offboarding, performance, document and export routes |
| 03 | HR database model | Prisma schema for employee, salary, attendance, leave, payroll, reviews, docs, audit | Add schema-level constraints/relations review and migration validation against all workflows |
| 04 | HR data security | Role middleware, owner-scoped employee and payslip access, audit writes, refresh token revocation | Manager hierarchy authorization, document signed URLs, salary field test matrix, MFA/session hardening |
| 05 | Python payroll engine | Decimal arithmetic, configurable divisors/overtime/rounding, deterministic hashes, API tests | Apply attendance/holiday/shift data to calculation, statutory rules only if specified and configured, benchmark |
| 06 | FastAPI workforce analytics | Headcount and attendance summary endpoints | Leave, hiring, attrition analytics with privacy-preserving aggregation and tests |
| 07 | Attendance and leave engine | Date uniqueness, overnight-shift schema fields, overlap prevention, transactional approval/balance update | DST/timezone boundary logic, holidays, weekends, partial days, leave cancellation/reversal, concurrency tests |
| 08 | Third-party integrations | Safe boundary documented | Email/calendar provider, object storage, mock payroll/bank file, webhook signatures and retry/idempotency |
| 09 | Docker HRMS stack | Compose for dedicated Postgres/Redis ports + API/Web/Python Dockerfiles | Add full service compose, workers, health checks, resource limits, production secrets and graceful job shutdown |
| 10 | Git and payroll governance | Repo and CI baseline | Branch protections, CODEOWNERS, PR templates, review evidence, migration approval workflow |
| 11 | CI/CD | GitHub Actions API/web/Python checks | PostgreSQL integration tests, security/dependency scans, image build, migration check, gated deployment |
| 12 | Payroll and HR testing | API baseline tests and Python payroll unit/API tests | React tests, Supertest DB integration, Playwright, role matrix, leap year, concurrency and failure-injection |
| 13 | API documentation | Route organization and OpenAPI-ready FastAPI docs | Complete Express OpenAPI spec and Postman collection for all endpoints |
| 14 | Secure deployment | Container recipes and environment template | HTTPS, private database, secret manager, encrypted backups, restore drill, monitoring and retention policy |
| 15 | Incident simulation | Request IDs, safe error envelope, logs, audit events and calculation hashes | Runbooks, synthetic fault drills, failed job recovery, evidence and regression fixes |

This map is intentionally honest: foundation code is not scored as completed production functionality until its remaining work and required evidence are finished.
