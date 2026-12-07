# Deploy PeopleCore for free (college demo)

Goal: a live HTTPS URL you can open during a review or submit in a report, without paying.

**Stack used:** Vercel (Next.js web) + Render (Express API and Python payroll, free web services) + Neon (free PostgreSQL).
Redis is not needed: `REDIS_URL` is validated at startup but never used, so the default value is fine.

```
Browser
  │
  ├── Vercel ──────────────── apps/web (Next.js)      free
  │
  ├── Render ──────────────── apps/api (Express)      free, sleeps when idle
  │        └── Render ─────── services/payroll (FastAPI)  free, sleeps when idle
  │
  └── Neon ────────────────── PostgreSQL              free
```

All an external examiner needs is the Vercel URL.

---

## 1. Create the database (Neon) — 3 minutes

1. Go to <https://neon.com> → **Sign up** with GitHub.
2. **Create project** → name `peoplecore`, region **Singapore** (closest to India) → Create.
3. On the project dashboard click **Connect**.
4. Turn **Connection pooling OFF** (Prisma is a long-running server, so the direct connection is simplest).
5. Copy the connection string. It looks like:

   ```
   postgresql://neondb_owner:XXXX@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

6. Keep it — this is your `DATABASE_URL`. If it does not end in `?sslmode=require`, add it.

> Neon free sleeps after ~5 minutes of inactivity but wakes in ~1 second. Storage limit 0.5 GB, more than enough for synthetic demo data.

## 2. Deploy the API + payroll engine (Render) — 5 minutes

The repo contains `render.yaml`, so Render configures both services for you.

1. Go to <https://render.com> → **Sign up** with GitHub (no card needed for free instances).
2. **New +** → **Blueprint** → choose the `Project-PeopleCore` repo → **Connect**.
3. Render reads `render.yaml` and shows two services: `peoplecore-api` and `peoplecore-payroll`. It asks for three secret values:
   | Key | Value to enter now |
   | --- | --- |
   | `DATABASE_URL` | the Neon connection string from step 1 |
   | `WEB_URL` | `http://localhost:3000` (temporary — fixed in step 4) |
   | `PAYROLL_SERVICE_URL` | `https://peoplecore-payroll.onrender.com` (use the exact URL Render shows for the payroll service if it differs) |
4. Click **Apply** / **Create**. First build takes 3–6 minutes.
5. When done, copy the API URL, e.g. `https://peoplecore-api.onrender.com`, and the payroll URL from each service page.
6. When done, copy the API URL, e.g. `https://peoplecore-api.onrender.com`, and the payroll URL from each service page. If any value needs correcting later, edit it under **Environment** → save (Render redeploys automatically).

What happens on the first API boot (`apps/api/scripts/start.mjs`):
1. `prisma db push` creates every table (this repo has no migration history).
2. If the database has no users, it runs the seed script.
3. The Express server starts on Render's port.

Check the API log for `[start] seeding demo data` and then `PeopleCore API listening`. The seed is skipped on later boots.

**Demo password:** the seed uses `ChangeMe123!` unless you set a `DEMO_PASSWORD` environment variable (10+ characters) **before the first boot**. To apply it after the service exists, add both variables in Render → `peoplecore-api` → **Environment**, save (this redeploys), then set `SEED_DEMO_DATA` back to `false`:

| Key | Value |
| --- | --- |
| `DEMO_PASSWORD` | your own 10+ character password |
| `SEED_DEMO_DATA` | `always` (one-time: forces the seed to re-hash demo passwords) |

> If Render says the service name is taken, edit the two `name:` values in `render.yaml`, commit and push; Render redeploys. The URLs change accordingly, so update `PAYROLL_SERVICE_URL`.

## 3. Deploy the web app (Vercel) — 3 minutes

1. Go to <https://vercel.com> → **Sign up** with GitHub.
2. **Add New…** → **Project** → import `Project-PeopleCore`.
3. Set **Root Directory** to `apps/web` (Vercel detects the npm workspace and installs from the repo root automatically).
4. Framework preset: **Next.js**. Leave build settings alone.
5. Add an environment variable for **Production** (and Preview if you like):
   | Key | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | `https://peoplecore-api.onrender.com/api/v1` |
6. **Deploy** (2–4 minutes). Copy the production URL, e.g. `https://project-peoplecore.vercel.app`.

`NEXT_PUBLIC_*` values are baked in at build time — if you change the API URL, redeploy, do not just edit the variable.

## 4. Connect web ↔ API (CORS) — 1 minute

The API only accepts browser requests from the exact `WEB_URL`.

1. Render → `peoplecore-api` → **Environment** → edit `WEB_URL` to the Vercel URL, e.g. `https://project-peoplecore.vercel.app`.
   - Must be `https`, no trailing slash, no path.
2. Save. Render redeploys the API.
3. Open the Vercel URL, sign in with `admin@peoplecore.local` and the demo password.

**Demo accounts** (all synthetic data): `admin@peoplecore.local`, `manager@peoplecore.local`, `employee@peoplecore.local`, `hr@peoplecore.local`, `payroll@peoplecore.local`.

---

## Before your demo / viva

Free Render services sleep after ~15 minutes of inactivity and take 30–60 seconds to wake.

1. Open these two URLs a few minutes early and wait until they return JSON:
   - `https://peoplecore-api.onrender.com/health`
   - `https://peoplecore-payroll.onrender.com/health`
2. Then open the web app. Login and payroll calculation both work; the payroll button calls the Python service, which times out after 15 seconds if it is still asleep.
3. Click payroll *Calculate* once while the examiner is not looking (or immediately after warming) so the numbers are ready.

Optional: create a free monitor at <https://cron-job.org> that pings the payroll `/health` every 10 minutes on presentation day. Do not leave it on permanently: Render's free plan gives **750 instance hours/month** across services, and two always-on services exceed that.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Browser console shows a CORS error | `WEB_URL` on Render must exactly match the browser origin (`https://…vercel.app`, no trailing slash). Save → wait for redeploy. |
| Login returns 401 with the right password | Password must be 10+ characters. If you added `DEMO_PASSWORD` after seeding, re-seed (below). |
| `P1001: Can't reach database server` | Bad `DATABASE_URL`; copy the Neon direct string again and ensure `?sslmode=require`. |
| `P1012` or schema errors on boot | Redeploy; the build must run `npm run db:generate` (already in `render.yaml`). |
| Web page loads but every request fails | `NEXT_PUBLIC_API_URL` is wrong or was set after the build. Fix it and redeploy on Vercel. |
| Render build fails at `npm ci` | `package-lock.json` is out of date; run `npm install` locally, commit the lockfile, push. |
| Payroll calculation returns 502 | The payroll service was asleep. Warm its `/health`, then retry. |
| Everything is slow on first click | Normal cold start on free hosting, not a bug. |

### Change the demo password later

The seed runs only when the database is empty. To re-hash the demo accounts with a new password, use the `DEMO_PASSWORD` + `SEED_DEMO_DATA=always` method in step 2, then set `SEED_DEMO_DATA=false`. Alternatively, run the seed from your laptop against the same Neon database:

```powershell
$env:DATABASE_URL = "postgresql://...neon.tech/neondb?sslmode=require"
$env:DEMO_PASSWORD = "YourNewDemoPass123"
npm run db:seed
```

`SEED_DEMO_DATA=false` skips seeding completely on boot. Do not use any of this on a database holding real data.

## Security notes (say this in the report)

- All records are synthetic; the app stores no real personal data.
- Change `DEMO_PASSWORD` and never publish admin credentials in a public README.
- JWT secrets are generated per service by Render and are not committed.
- Free hosting is a demo environment, not production: no backups, no guaranteed uptime, no custom domain/TLS ownership, and services sleep when idle.
- `.env` stays out of Git; the repo only contains `.env.example`.

## Other free options (not needed here)

- **Oracle Cloud Always Free VM + Docker Compose**: the whole stack on one VM, no cold starts, but manual server/TLS setup — not "easy".
- **Railway / Fly.io**: simpler single-platform deploys, but only trial credit, not permanently free.
- **Render free PostgreSQL**: easiest, but free databases expire after ~30 days; Neon does not.

## Files added for this setup

- `render.yaml` — Render Blueprint for the API and payroll services.
- `apps/api/scripts/start.mjs` — schema push, first-boot seed, then start the API.
- `apps/api/src/app.ts` — `trust proxy` so rate limiting works behind Render's proxy.
- `apps/api/prisma/seed.ts` — optional `DEMO_PASSWORD` environment variable.
