import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { ApiError } from './error.js';

export interface AuthUser {
  id: number;
  email: string | null;
  phone_number: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'Authentication required');
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as unknown as { sub: number; email: string | null; phone_number: string | null };
    req.user = { id: Number(payload.sub), email: payload.email, phone_number: payload.phone_number };
    next();
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
}
