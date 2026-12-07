import { Router } from 'express';
import { z } from 'zod';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../db.js';
import { allowRoles } from '../../middleware/auth.js';
import type { AuthRequest } from '../../types.js';
import { writeAudit } from '../audit/audit.service.js';

export const attendanceRouter = Router();
const elevated = allowRoles(Role.HR_OFFICER, Role.ADMIN, Role.MANAGER);

const punch = z.object({
  employeeId: z.string().optional(),
  workDate: z.coerce.date(),
  clockIn: z.coerce.date().optional(),
  clockOut: z.coerce.date().optional(),
  shiftId: z.string().optional(),
  timezone: z.string().min(1).max(80).default('Asia/Kolkata'),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME', 'HOLIDAY']).default('PRESENT'),
});

attendanceRouter.get('/', allowRoles(Role.EMPLOYEE, Role.MANAGER, Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const from = req.query.from ? z.coerce.date().parse(req.query.from) : undefined;
    const to = req.query.to ? z.coerce.date().parse(req.query.to) : undefined;
    const requestedId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
    const principal = req.principal!;

    if (principal.role === Role.EMPLOYEE && requestedId && requestedId !== principal.employeeId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot view another employee attendance' } });
    }

    const where: Prisma.AttendanceRecordWhereInput = {
      workDate: { gte: from, lte: to },
      ...(principal.role === Role.EMPLOYEE
        ? { employeeId: principal.employeeId ?? '__none__' }
        : principal.role === Role.MANAGER
          ? (requestedId === principal.employeeId
              ? { employeeId: principal.employeeId ?? '__none__' }
              : {
                  ...(requestedId ? { employeeId: requestedId } : {}),
                  employee: { is: { managerId: principal.employeeId ?? '__none__' } },
                })
          : (requestedId ? { employeeId: requestedId } : {})),
    };

    const rows = await prisma.attendanceRecord.findMany({
      where,
      orderBy: { workDate: 'desc' },
      take: 200,
      // The UI reads row.employee and row.shift; include both relations in the API response.
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeCode: true,
            workEmail: true,
            title: true,
          },
        },
        shift: { select: { name: true, timezone: true } },
      },
    });

    return res.json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

attendanceRouter.post('/punch', allowRoles(Role.EMPLOYEE, Role.MANAGER, Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const input = punch.parse(req.body);
    const employeeId = req.principal!.role === Role.EMPLOYEE ? req.principal!.employeeId : input.employeeId;
    if (!employeeId) return res.status(400).json({ error: { code: 'EMPLOYEE_REQUIRED', message: 'Employee must be specified' } });
    if (req.principal!.role === Role.EMPLOYEE && input.employeeId && input.employeeId !== req.principal!.employeeId) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Cannot record attendance for another employee' } });
    }
    if (req.principal!.role === Role.MANAGER && employeeId !== req.principal!.employeeId &&
      (await prisma.employee.count({ where: { id: employeeId, managerId: req.principal!.employeeId } })) === 0) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Managers can only record attendance for their direct reports' } });
    }
    if (input.clockOut && input.clockIn && input.clockOut <= input.clockIn) {
      return res.status(400).json({ error: { code: 'INVALID_TIME_RANGE', message: 'Clock-out must be after clock-in' } });
    }
    const shift = input.shiftId ? await prisma.shift.findUnique({ where: { id: input.shiftId }, select: { breakMinutes: true } }) : null;
    const workedMinutes = input.clockOut && input.clockIn
      ? Math.max(0, Math.floor((input.clockOut.getTime() - input.clockIn.getTime()) / 60000) - (shift?.breakMinutes ?? 0))
      : 0;
    const date = new Date(Date.UTC(input.workDate.getUTCFullYear(), input.workDate.getUTCMonth(), input.workDate.getUTCDate()));
    const row = await prisma.attendanceRecord.upsert({
      where: { employeeId_workDate: { employeeId, workDate: date } },
      create: { employeeId, workDate: date, clockIn: input.clockIn, clockOut: input.clockOut, shiftId: input.shiftId, timezone: input.timezone, status: input.status, workedMinutes },
      update: { clockIn: input.clockIn, clockOut: input.clockOut, shiftId: input.shiftId, timezone: input.timezone, status: input.status, workedMinutes },
    });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'ATTENDANCE_RECORDED', entityType: 'AttendanceRecord', entityId: row.id, requestId: req.requestId });
    return res.status(201).json({ data: row });
  } catch (error) {
    return next(error);
  }
});

attendanceRouter.post('/:id/correction', elevated, async (req: AuthRequest, res, next) => {
  try {
    const body = z.object({
      clockIn: z.coerce.date().nullable(),
      clockOut: z.coerce.date().nullable(),
      status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'WORK_FROM_HOME', 'HOLIDAY']),
      reason: z.string().trim().min(8).max(500),
    }).parse(req.body);
    if (body.clockIn && body.clockOut && body.clockOut <= body.clockIn) {
      return res.status(400).json({ error: { code: 'INVALID_TIME_RANGE', message: 'Clock-out must be after clock-in' } });
    }
    const current = await prisma.attendanceRecord.findUnique({ where: { id: req.params.id }, select: { shiftId: true } });
    if (!current) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Attendance record not found' } });
    const shift = current.shiftId ? await prisma.shift.findUnique({ where: { id: current.shiftId }, select: { breakMinutes: true } }) : null;
    const workedMinutes = body.clockIn && body.clockOut
      ? Math.max(0, Math.floor((body.clockOut.getTime() - body.clockIn.getTime()) / 60000) - (shift?.breakMinutes ?? 0))
      : 0;
    const row = await prisma.attendanceRecord.update({
      where: { id: req.params.id },
      data: { clockIn: body.clockIn, clockOut: body.clockOut, status: body.status, workedMinutes, correctionReason: body.reason },
    });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'ATTENDANCE_CORRECTED', entityType: 'AttendanceRecord', entityId: row.id, requestId: req.requestId, metadata: { reason: body.reason } });
    return res.json({ data: row });
  } catch (error) {
    return next(error);
  }
});

attendanceRouter.get('/shifts', allowRoles(Role.EMPLOYEE, Role.MANAGER, Role.HR_OFFICER, Role.ADMIN), async (_req, res, next) => {
  try {
    const shifts = await prisma.shift.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    return res.json({ data: shifts });
  } catch (error) {
    return next(error);
  }
});

attendanceRouter.post('/shifts', allowRoles(Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const input = z.object({
      name: z.string().min(2).max(80),
      timezone: z.string().min(1).max(80).default('Asia/Kolkata'),
      startMinute: z.number().int().min(0).max(1439),
      endMinute: z.number().int().min(0).max(1439),
      graceMinutes: z.number().int().min(0).max(180).default(10),
      breakMinutes: z.number().int().min(0).max(720).default(0),
    }).parse(req.body);
    const row = await prisma.shift.create({ data: { ...input, crossesMidnight: input.endMinute <= input.startMinute } });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'SHIFT_CREATED', entityType: 'Shift', entityId: row.id, requestId: req.requestId });
    return res.status(201).json({ data: row });
  } catch (error) {
    return next(error);
  }
});
