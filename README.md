# PeopleCore

**Employee Lifecycle, Attendance, Leave & Payroll Platform** — an advanced HRMS/workforce-management project aligned to the 15-assessment PeopleCore handbook.

> This repository uses synthetic employee and salary data. It is a learning/demo system, not a statutory payroll product or a payment processor.

## Architecture
- `apps/web`: Next.js App Router + React + TypeScript + Tailwind.
- `apps/api`: Express + TypeScript + Prisma, RBAC, workflow APIs and audit trail.
- `services/payroll`: Python/FastAPI service using `Decimal` for money calculations and deterministic calculation hashes.
- PostgreSQL: authoritative employee and payroll records.
- Redis: reserved for jobs/cache; worker lifecycle is a follow-on implementation.

See [architecture](docs/ARCHITECTURE.md) and [15-assessment map](docs/ASSESSMENT-MAP.md).

## Prerequisites
- Node.js 22+
- npm 10+
- Python 3.11+
- Docker Desktop with Compose

## Local setup (Windows PowerShell)
1. Copy `.env.example` to `.env` and replace both JWT secrets with different random strings of at least 32 characters.
2. Start the isolated database/cache containers:
   ```powershell
   docker compose up -d postgres redis
   ```
3. Install JavaScript dependencies and generate Prisma Client:
   ```powershell
   npm install
   npm run db:generate
   ```
4. Apply the schema to the local database:
   ```powershell
   npm run db:migrate
   ```
5. Seed synthetic leave types, departments, a demo shift and a local admin:
   ```powershell
   npm run db:seed
   ```
6. Start the Python service in a separate PowerShell window:
   ```powershell
   cd services/payroll
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8101
   ```
7. Start the web and API workspaces from the repository root:
   ```powershell
   npm run dev
   ```
8. Open `http://localhost:3000` and sign in with the demo account printed by the seed script.

The seed script creates five local-only accounts: `admin@peoplecore.local`, `manager@peoplecore.local`, `employee@peoplecore.local`, `hr@peoplecore.local`, and `payroll@peoplecore.local`. All use `ChangeMe123!` for local demonstration. Change/remove these credentials before any deployment; never use the demo password publicly.

## Deploy for free (live demo)
An easy free stack — Vercel (web) + Render (API and payroll) + Neon (PostgreSQL) — is documented step by step in [docs/DEPLOY-FREE.md](docs/DEPLOY-FREE.md). The repo ships a `render.yaml` blueprint and a first-boot script that creates the schema and seeds the demo data. Set `DEMO_PASSWORD` before the first deploy instead of keeping the default demo password.

## Environment variables
See `.env.example`. `DATABASE_URL`, JWT secrets, `REDIS_URL`, and service URLs are validated at API startup. Do not commit `.env`.

## Tests and quality checks
```powershell
npm run lint
npm test
npm run build
```
Python tests can also run independently:
```powershell
cd services/payroll
python -m pytest -q
```

## API overview
Base path: `/api/v1`.
- `/auth`: login, refresh, logout, current principal.
- `/employees`: paginated directory and HR employee profile create/update.
- `/attendance`: records, punch upsert and correction.
- `/leave`: leave types, requests and decisions.
- `/payroll`: pay periods, calculation, approval and owner/role-checked payslip retrieval.
- `/audit`: HR/admin audit event query.
- `/performance`: scoped review listing, reviewer submission, employee acknowledgement.
- `/onboarding`: employee checklist retrieval and HR-managed checklist updates.
- `/health`: service health.

FastAPI docs are available at `http://localhost:8101/docs` while the payroll service is running.

## Data and security notes
- All personal records in the seed setup are synthetic.
- Never log access tokens, salary payloads or sensitive document contents.
- Salary details are separated into restricted tables and are not selected by the employee directory.
- Payroll periods and payslips have uniqueness constraints and explicit approval states.
- The system does not connect to a bank or execute payments. The current payroll calculations are configurable demonstration rules, not statutory tax, provident-fund, or legal payroll advice.

## Current implementation status
This is an evolving assessment implementation. Performance and onboarding API workflows are included in the workflow phase; secure binary document storage, complete workforce analytics, provider-backed integrations, production cloud deployment, and full end-to-end/security evidence remain to be completed. The [assessment map](docs/ASSESSMENT-MAP.md) distinguishes implemented foundations from incomplete assessment scope. Specifically, production deployment, persistent worker recovery, third-party integrations, secure document storage, comprehensive performance workflows, all analytics, and full end-to-end/security evidence remain to be completed. Do not claim all 15 assessments are complete yet.
