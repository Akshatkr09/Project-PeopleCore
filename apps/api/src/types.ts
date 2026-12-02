import type { Request } from 'express';
import type { Role } from '@prisma/client';
export type AuthPrincipal = { userId: string; role: Role; employeeId: string | null };
export type AuthRequest = Request & { principal?: AuthPrincipal; requestId?: string };
