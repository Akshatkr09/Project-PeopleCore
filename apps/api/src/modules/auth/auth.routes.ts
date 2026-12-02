import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '../../db.js';
import { env } from '../../config.js';
import { authenticate } from '../../middleware/auth.js';
import type { AuthRequest } from '../../types.js';
import { writeAudit } from '../audit/audit.service.js';
export const authRouter = Router();
const credentials = z.object({ email: z.string().email().transform(v=>v.toLowerCase()), password: z.string().min(10).max(128) });
function accessToken(user: { id: string; role: string; tokenVersion: number }) { return jwt.sign({ role: user.role, ver: user.tokenVersion }, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'] }); }
authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = credentials.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email }, include: { employee: { select: { id: true, firstName: true, lastName: true, employeeCode: true, title: true } } } });
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' } });
    const refresh = randomBytes(48).toString('base64url');
    await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(refresh).digest('hex'), expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400000) } });
    await writeAudit({ actorUserId: user.id, action: 'AUTH_LOGIN', entityType: 'User', entityId: user.id, requestId: (req as AuthRequest).requestId });
    res.json({ data: { accessToken: accessToken(user), refreshToken: refresh, user: { id: user.id, email: user.email, role: user.role, employee: user.employee } } });
  } catch (e) { next(e); }
});
authRouter.post('/refresh', async (req, res, next) => {
  try {
    const token = z.string().min(40).parse(req.body.refreshToken);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const record = await prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!record || record.revokedAt || record.expiresAt < new Date()) return res.status(401).json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid or expired' } });
    const user = await prisma.user.findUnique({ where: { id: record.userId } });
    if (!user?.isActive) return res.status(401).json({ error: { code: 'SESSION_REVOKED', message: 'Session is no longer active' } });
    const replacement = randomBytes(48).toString('base64url');
    await prisma.$transaction([prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } }), prisma.refreshToken.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(replacement).digest('hex'), expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400000) } })]);
    res.json({ data: { accessToken: accessToken(user), refreshToken: replacement } });
  } catch (e) { next(e); }
});
authRouter.post('/logout', authenticate, async (req: AuthRequest, res, next) => {
  try {
    await prisma.user.update({ where: { id: req.principal!.userId }, data: { tokenVersion: { increment: 1 } } });
    if (typeof req.body.refreshToken === 'string') await prisma.refreshToken.updateMany({ where: { userId: req.principal!.userId, tokenHash: createHash('sha256').update(req.body.refreshToken).digest('hex'), revokedAt: null }, data: { revokedAt: new Date() } });
    await writeAudit({ actorUserId: req.principal!.userId, action: 'AUTH_LOGOUT', entityType: 'User', entityId: req.principal!.userId, requestId: req.requestId });
    res.status(204).end();
  } catch (e) { next(e); }
});
authRouter.get('/me', authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.principal!.userId }, select: { id: true, email: true, role: true, employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, title: true, department: { select: { name: true } } } } } });
  res.json({ data: user });
});
