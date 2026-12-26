import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/jwt.js';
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
      authToken?: { value: string; expiresAt: number };
    }
  }
}

export function optionalUserId(req: Request): number | undefined {
  const header = req.headers.authorization;
  if (!header) return undefined;
  try {
    return verifyToken(header.startsWith('Bearer ') ? header.slice(7) : '').id;
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new ApiError(401, 'Authentication required');
  try {
    const { expiresAt, ...user } = verifyToken(token);
    req.user = user;
    req.authToken = { value: token, expiresAt };
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
  next();
}
