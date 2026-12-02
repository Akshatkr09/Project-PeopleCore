import jwt from 'jsonwebtoken';
import type { Response, NextFunction } from 'express';
import { env } from '../config.js';
import { prisma } from '../db.js';
import type { AuthRequest } from '../types.js';
import type { Role } from '@prisma/client';
export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
    const payload = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    if (typeof payload.sub !== 'string' || typeof payload.role !== 'string') throw new Error('Invalid token');
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, isActive: true, tokenVersion: true, employee: { select: { id: true } } } });
    if (!user?.isActive || user.tokenVersion !== payload.ver) return res.status(401).json({ error: { code: 'TOKEN_REVOKED', message: 'Session expired' } });
    req.principal = { userId: user.id, role: user.role, employeeId: user.employee?.id ?? null };
    next();
  } catch { return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired access token' } }); }
}
export function allowRoles(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.principal) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
    if (!roles.includes(req.principal.role)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action' } });
    next();
  };
}
