# PeopleCore

**A Full-Stack HRMS & Workforce Management Platform**

PeopleCore is a modular Human Resource Management System (HRMS) designed to manage employee records, attendance, leave, payroll workflows, and workforce operations through a unified application.

The project follows a multi-service architecture with a Next.js frontend, an Express and TypeScript backend, and a Python-based payroll service.

<p align="center">
  <a href="https://project-peoplecore-web.vercel.app"><strong>Live Demo</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Akshatkr09/Project-PeopleCore"><strong>GitHub Repository</strong></a>
</p>

> **Note:** PeopleCore is an assessment and demonstration project. It uses synthetic employee and salary data and is not intended for real-world statutory payroll processing or financial transactions.

---

## Overview

PeopleCore aims to bring essential HR operations into one organized workspace, with a focus on structured employee records, role-based access, workflow management, and auditable operations.

### Core Modules

- **Employee Management** — Maintain employee profiles and workforce records.
- **Attendance Management** — Record attendance, manage corrections, and track employee attendance.
- **Leave Management** — Submit, review, and manage leave requests.
- **Payroll Management** — Manage pay periods, calculate payroll, and handle approval workflows.
- **Performance Management** — Support performance review and acknowledgement workflows.
- **Onboarding** — Manage new-hire checklists and onboarding progress.
- **Audit Logging** — Maintain records of important application activities.
- **Workforce Analytics** — Provide headcount and attendance summaries through the payroll service.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| ORM | Prisma |
| Database | PostgreSQL |
| Cache / Queue Infrastructure | Redis |
| Payroll Service | Python, FastAPI |
| Validation | Zod |
| Testing | Vitest, Pytest |
| Containerization | Docker, Docker Compose |
| Deployment | Vercel |

---

## System Architecture

PeopleCore is organized as a monorepo containing three application services.

```text
PeopleCore/
│
├── apps/
│   ├── web/                  # Next.js frontend
│   │
│   └── api/                  # Express + TypeScript API
│       ├── prisma/
│       ├── scripts/
│       └── src/
│           ├── config.ts
│           ├── modules/
│           ├── middleware/
│           └── server.ts
│
├── services/
│   └── payroll/              # Python FastAPI service
│       ├── app/
│       ├── tests/
│       └── requirements.txt
│
├── docs/
├── docker-compose.yml
├── package.json
├── package-lock.json
├── vercel.json
└── README.md
```

### Service Responsibilities

| Service | Framework | Responsibility |
|---|---|---|
| Web | Next.js | User interface and application pages |
| API | Express.js | Authentication, business logic, database operations, and workflows |
| Payroll | FastAPI | Payroll calculations and workforce analytics |

### Request Flow

```text
                 User
                   |
                   v
             Next.js Web
                   |
                   v
             Express API
              /       \
             v         v
        PostgreSQL   FastAPI
                        |
                        v
                  Payroll Engine
```

The API communicates with the payroll service through a configurable service URL. In the Vercel Services deployment configuration, this connection uses an internal service binding.

---

## Local Development Setup

### Prerequisites

Make sure you have the following installed:

- Node.js 22+
- npm 10+
- Python 3.11+
- Docker Desktop
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Akshatkr09/Project-PeopleCore.git

cd Project-PeopleCore
```

### 2. Configure Environment Variables

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Update the required values in `.env`, especially:

```env
DATABASE_URL=postgresql://peoplecore:peoplecore_dev@localhost:5441/peoplecore?schema=public

REDIS_URL=redis://localhost:6391

JWT_ACCESS_SECRET=your_access_secret_at_least_32_characters

JWT_REFRESH_SECRET=your_refresh_secret_at_least_32_characters

PAYROLL_SERVICE_URL=http://127.0.0.1:8101
```

Use different, randomly generated JWT secrets. Never commit your `.env` file.

### 3. Start PostgreSQL and Redis

```bash
docker compose up -d postgres redis
```

### 4. Install Dependencies

```bash
npm install
```

Generate the Prisma Client:

```bash
npm run db:generate
```

### 5. Apply Database Migrations

```bash
npm run db:migrate
```

### 6. Seed the Database

```bash
npm run db:seed
```

The seed script creates synthetic demonstration records and local demo accounts.

**Do not use the seeded credentials in a public deployment.**

### 7. Start the Payroll Service

Open a separate terminal:

```powershell
cd services/payroll

py -3.11 -m venv .venv

.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt

uvicorn app.main:app --reload --port 8101
```

FastAPI documentation:

```text
http://localhost:8101/docs
```

### 8. Start the Web and API Applications

From the repository root:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

---

## API Overview

The Express API uses the following base path:

```text
/api/v1
```

| Module | Responsibility |
|---|---|
| `/auth` | Login, refresh, logout, and current user |
| `/employees` | Employee directory and profile management |
| `/attendance` | Attendance records and corrections |
| `/leave` | Leave types, requests, and approval decisions |
| `/payroll` | Pay periods, calculations, approvals, and payslips |
| `/audit` | Audit event queries |
| `/performance` | Performance review workflows |
| `/onboarding` | Employee onboarding checklists |

The FastAPI service provides payroll calculation and workforce analytics endpoints.

---

## Testing and Quality Checks

Run the following commands from the repository root.

**Lint**

```bash
npm run lint
```

**Tests**

```bash
npm test
```

**Production Build**

```bash
npm run build
```

Python tests can also be executed independently:

```bash
cd services/payroll

python -m pytest -q
```

---

## Deployment

The web application has a live Vercel deployment:

**Live URL:** https://project-peoplecore-web.vercel.app

The intended deployment architecture uses Vercel Services to organize the three applications:

| Service | Public Access |
|---|---|
| Web | `/` |
| API | `/api/*` |
| Payroll | Internal service communication |

The API communicates with Payroll through the `PAYROLL_SERVICE_URL` service binding.

The deployment requires externally hosted PostgreSQL and Redis instances, along with correctly configured production environment variables.

### Required Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_URL` | Redis connection |
| `JWT_ACCESS_SECRET` | Access-token signing |
| `JWT_REFRESH_SECRET` | Refresh-token signing |
| `WEB_URL` | Frontend origin |
| `NODE_ENV` | Runtime environment |
| `PAYROLL_SERVICE_URL` | Internal Payroll service URL, supplied by the Vercel binding |

Never expose database credentials, JWT secrets, or internal service URLs in frontend code.

---

## Security and Data Handling

Security considerations implemented in the project include:

- Token-based authentication.
- Role-based access control.
- Protected API routes.
- Request validation.
- Employee and payslip access restrictions.
- Audit event recording.
- Separation of restricted salary information from general employee directory data.
- Synthetic demonstration data.

The application does not connect to banking systems or execute salary payments.

---

## Current Implementation Status

PeopleCore is an evolving assessment project. Its core application structure and several HR workflows are implemented, but additional work is required before it can be considered production-ready.

| Area | Status |
|---|---|
| Frontend and application navigation | Implemented foundation |
| Authentication and role-based access | Implemented foundation |
| Employee management | Implemented foundation |
| Attendance and leave workflows | Implemented foundation |
| Payroll calculation service | Implemented foundation |
| Audit logging | Implemented foundation |
| Onboarding and performance APIs | Implemented foundation |
| Workforce analytics | Partial |
| Secure document storage | Requires further implementation |
| Background worker recovery | Requires further implementation |
| Third-party integrations | Not fully implemented |
| Comprehensive end-to-end and security testing | Remaining work |

For a more detailed breakdown, see:

- [Architecture Documentation](docs/ARCHITECTURE.md)
- [Assessment Mapping](docs/ASSESSMENT-MAP.md)
- [Deployment Runbook](docs/DEPLOYMENT-RUNBOOK.md)

---

## Project Goals

PeopleCore was developed to explore and demonstrate practical full-stack engineering concepts, including:

- Designing a modular monorepo architecture.
- Building REST APIs with TypeScript and Express.
- Integrating PostgreSQL through Prisma.
- Developing a separate Python microservice.
- Implementing authentication and role-based authorization.
- Managing business workflows and audit records.
- Containerizing services with Docker.
- Running automated tests and production builds.
- Deploying a multi-service application.

---

## Disclaimer

PeopleCore is a learning and demonstration project. All seeded employee and salary information is synthetic. Payroll calculations use configurable demonstration rules and should not be treated as statutory tax, provident fund, or legal payroll calculations.

---

**Built as a full-stack HRMS and workforce management assessment project.**
