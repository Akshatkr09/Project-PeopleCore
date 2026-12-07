import { Router } from 'express';
import { z } from 'zod';
import { Prisma, Role, ReviewStatus } from '@prisma/client';
import { prisma } from '../../db.js';
import { allowRoles } from '../../middleware/auth.js';
import type { AuthRequest } from '../../types.js';
import { writeAudit } from '../audit/audit.service.js';

export const performanceRouter = Router();
const readRoles = allowRoles(Role.EMPLOYEE, Role.MANAGER, Role.HR_OFFICER, Role.ADMIN);
const createSchema = z.object({ employeeId: z.string().min(1), reviewerId: z.string().min(1), periodStart: z.coerce.date(), periodEnd: z.coerce.date() });
const updateSchema = z.object({ rating: z.number().min(1).max(5).optional(), strengths: z.string().max(4000).nullable().optional(), improvements: z.string().max(4000).nullable().optional(), goals: z.array(z.object({ title: z.string().min(1).max(160), targetDate: z.string().optional(), status: z.enum(['NOT_STARTED','IN_PROGRESS','DONE']).default('NOT_STARTED') })).max(30).optional() });

performanceRouter.get('/', readRoles, async (req: AuthRequest, res, next) => {
  try {
    const where: Prisma.PerformanceReviewWhereInput = req.principal!.role === Role.EMPLOYEE
      ? { employeeId: req.principal!.employeeId ?? '__none__' }
      : req.principal!.role === Role.MANAGER
        ? { OR: [{ reviewerId: req.principal!.employeeId ?? '__none__' }, { employee: { is: { managerId: req.principal!.employeeId ?? '__none__' } } }] }
        : {};
    const data = await prisma.performanceReview.findMany({ where, orderBy: [{ periodEnd: 'desc' }, { createdAt: 'desc' }], take: 200, include: { employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true } }, reviewer: { select: { id: true, firstName: true, lastName: true } } } });
    res.json({ data });
  } catch (error) { next(error); }
});

performanceRouter.post('/', allowRoles(Role.MANAGER, Role.HR_OFFICER, Role.ADMIN), async (req: AuthRequest, res, next) => {
  try {
    const input = createSchema.parse(req.body);
    if (input.periodEnd < input.periodStart) return res.status(400).json({ error: { code: 'INVALID_REVIEW_PERIOD', message: 'Review end must be on or after review start' } });
    if (req.principal!.role === Role.MANAGER && input.reviewerId !== req.principal!.employeeId) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Managers can only create reviews as themselves' } });
    if (req.principal!.role === Role.MANAGER && await prisma.employee.count({ where: { id: input.employeeId, managerId: req.principal!.employeeId } }) === 0) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Managers can only review direct reports' } });
    const employee = await prisma.employee.findUnique({ where: { id: input.employeeId }, select: { id: true } });
    const reviewer = await prisma.employee.findUnique({ where: { id: input.reviewerId }, select: { id: true } });
    if (!employee || !reviewer) return res.status(400).json({ error: { code: 'INVALID_REVIEW_PARTICIPANT', message: 'Employee and reviewer must exist' } });
    const row = await prisma.performanceReview.create({ data: input, include: { employee: { select: { id: true, firstName: true, lastName: true } }, reviewer: { select: { id: true, firstName: true, lastName: true } } } });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'PERFORMANCE_REVIEW_CREATED', entityType: 'PerformanceReview', entityId: row.id, requestId: req.requestId });
    res.status(201).json({ data: row });
  } catch (error) { next(error); }
});

performanceRouter.patch('/:id', readRoles, async (req: AuthRequest, res, next) => {
  try {
    const id = z.string().min(1).parse(req.params.id);
    const existing = await prisma.performanceReview.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Performance review not found' } });
    const role = req.principal!.role;
    const isReviewer = req.principal!.employeeId === existing.reviewerId;
    const isSubject = req.principal!.employeeId === existing.employeeId;
    if (role === Role.EMPLOYEE && (!isSubject || existing.status !== ReviewStatus.SUBMITTED)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You can only acknowledge your submitted review' } });
    if (role === Role.MANAGER && !isReviewer) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You can only update reviews assigned to you' } });
    if ((role === Role.HR_OFFICER || role === Role.ADMIN) && !isReviewer) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only the assigned reviewer can edit this review' } });
    if (role === Role.EMPLOYEE) {
      const row = await prisma.performanceReview.update({ where: { id }, data: { status: ReviewStatus.ACKNOWLEDGED } });
      await writeAudit({ actorUserId: req.principal!.userId, action: 'PERFORMANCE_REVIEW_ACKNOWLEDGED', entityType: 'PerformanceReview', entityId: id, requestId: req.requestId });
      return res.json({ data: row });
    }
    if (existing.status !== ReviewStatus.DRAFT) return res.status(409).json({ error: { code: 'INVALID_STATE', message: 'Only draft reviews can be edited' } });
    const input = updateSchema.parse(req.body);
    const row = await prisma.performanceReview.update({ where: { id }, data: { ...input, rating: input.rating === undefined ? undefined : new Prisma.Decimal(input.rating), goals: input.goals as Prisma.InputJsonValue | undefined, status: ReviewStatus.SUBMITTED, submittedAt: new Date() } });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'PERFORMANCE_REVIEW_SUBMITTED', entityType: 'PerformanceReview', entityId: id, requestId: req.requestId });
    res.json({ data: row });
  } catch (error) { next(error); }
});
