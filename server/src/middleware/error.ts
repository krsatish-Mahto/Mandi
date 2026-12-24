import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function ok(res: Response, data: unknown, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function fail(res: Response, message: string, status = 400, error?: unknown) {
  return res.status(status).json({ success: false, message, data: null, error: error ?? null });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ success: false, message: err.message, data: null, error: null });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: err.errors[0]?.message || 'Invalid request body',
      data: null,
      error: err.flatten().fieldErrors,
    });
  }
  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    return fail(res, tooLarge ? 'Image must be at most 5 MB' : err.message, tooLarge ? 413 : 400);
  }
  console.error('[error]', err);
  return res.status(500).json({ success: false, message: 'Internal server error', data: null, error: null });
}
