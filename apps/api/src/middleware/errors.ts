import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Please check the submitted fields', details: err.flatten() } });
  const status = Number((err as { status?: number })?.status) || 500;
  const code = (err as { code?: string })?.code || 'INTERNAL_ERROR';
  const message = status >= 500 ? 'An unexpected error occurred' : (err as Error).message;
  if (status >= 500) console.error(JSON.stringify({ level: 'error', requestId: (req as {requestId?:string}).requestId, message: (err as Error)?.message }));
  return res.status(status).json({ error: { code, message } });
};
