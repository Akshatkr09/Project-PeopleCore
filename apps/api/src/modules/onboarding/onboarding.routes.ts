import { Router } from 'express';
import { z } from 'zod';
import { Role, OnboardingStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { allowRoles } from '../../middleware/auth.js';
import type { AuthRequest } from '../../types.js';
import { writeAudit } from '../audit/audit.service.js';

export const onboardingRouter = Router();
const taskSchema = z.array(z.object({ id: z.string().min(1).max(60), title: z.string().min(1).max(160), completed: z.boolean(), dueDate: z.string().optional() })).max(60);

onboardingRouter.get('/:employeeId', allowRoles(Role.EMPLOYEE, Role.MANAGER, Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const employeeId = z.string().min(1).parse(req.params.employeeId);
    const role = req.principal!.role;
    if (role === Role.EMPLOYEE && employeeId !== req.principal!.employeeId) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You can only view your own onboarding' } });
    if (role === Role.MANAGER && employeeId !== req.principal!.employeeId && await prisma.employee.count({ where: { id: employeeId, managerId: req.principal!.employeeId } }) === 0) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You can only view direct reports onboarding' } });
    const data = await prisma.onboardingRecord.findUnique({ where: { employeeId }, include: { employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, hireDate: true } } } });
    if (!data) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Onboarding record not found' } });
    res.json({ data });
  } catch (error) { next(error); }
});

onboardingRouter.put('/:employeeId', allowRoles(Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const employeeId = z.string().min(1).parse(req.params.employeeId);
    const input = z.object({ tasks: taskSchema }).parse(req.body);
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true } });
    if (!employee) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Employee not found' } });
    const completed = input.tasks.length > 0 && input.tasks.every(task => task.completed);
    const status = completed ? OnboardingStatus.COMPLETED : input.tasks.some(task => task.completed) ? OnboardingStatus.IN_PROGRESS : OnboardingStatus.NOT_STARTED;
    const now = new Date();
    const row = await prisma.onboardingRecord.upsert({ where: { employeeId }, create: { employeeId, tasks: input.tasks as Prisma.InputJsonValue, status, startedAt: status === OnboardingStatus.NOT_STARTED ? null : now, completedAt: completed ? now : null }, update: { tasks: input.tasks as Prisma.InputJsonValue, status, startedAt: status === OnboardingStatus.NOT_STARTED ? null : undefined, completedAt: completed ? now : null } });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'ONBOARDING_UPDATED', entityType: 'OnboardingRecord', entityId: row.id, requestId: req.requestId, metadata: { status, taskCount: input.tasks.length } });
    res.json({ data: row });
  } catch (error) { next(error); }
});
