import { prisma } from '../../db.js';
import { Prisma } from '@prisma/client';
export async function writeAudit(input: { actorUserId?: string; action: string; entityType: string; entityId: string; requestId?: string; ipAddress?: string; metadata?: Record<string, unknown> }) {
  return prisma.auditLog.create({ data: { actorUserId: input.actorUserId, action: input.action, entityType: input.entityType, entityId: input.entityId, requestId: input.requestId, ipAddress: input.ipAddress, metadata: input.metadata as Prisma.InputJsonValue | undefined } });
}
