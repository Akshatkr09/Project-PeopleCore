import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config.js';
import { prisma } from './db.js';
import { requestContext } from './middleware/request-context.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { employeesRouter } from './modules/employees/employees.routes.js';
import { attendanceRouter } from './modules/attendance/attendance.routes.js';
import { leaveRouter } from './modules/leave/leave.routes.js';
import { payrollRouter } from './modules/payroll/payroll.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { onboardingRouter } from './modules/onboarding/onboarding.routes.js';
import { performanceRouter } from './modules/performance/performance.routes.js';

export const app = express();

app.disable('x-powered-by');
// Hosted platforms (Render, Fly, etc.) terminate TLS at one proxy in front of us.
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: env.WEB_URL, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(requestContext);

// Public liveness/readiness endpoints.
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'peoplecore-api',
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', database: 'ok' });
  } catch {
    res.status(503).json({ status: 'not_ready', database: 'unavailable' });
  }
});

// Login and refresh are public. /logout and /me apply authenticate inside auth.routes.ts.
app.use(
  '/api/v1/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  authRouter,
);

// Every business router must authenticate first so allowRoles() receives req.principal.
// Role-level authorization remains inside each route, preserving its existing policy.
app.use('/api/v1/employees', authenticate, employeesRouter);
app.use('/api/v1/attendance', authenticate, attendanceRouter);
app.use('/api/v1/leave', authenticate, leaveRouter);
app.use('/api/v1/payroll', authenticate, payrollRouter);
app.use('/api/v1/audit', authenticate, auditRouter);
app.use('/api/v1/onboarding', authenticate, onboardingRouter);
app.use('/api/v1/performance', authenticate, performanceRouter);

app.use((_req, res) =>
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found' },
  }),
);

app.use(errorHandler);
