import type { Request } from 'express';
import { ApiError } from './error.js';

function positiveInteger(value: unknown, name: string): number {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new ApiError(400, 'Invalid ' + name);
  }
  return Number(value);
}

export function resourceId(req: Request, name: string) {
  return positiveInteger(req.params.id, name + ' ID');
}

export function pagination(req: Request) {
  const page = positiveInteger(req.query.page ?? '1', 'page');
  const limit = positiveInteger(req.query.limit ?? '20', 'limit');
  if (limit > 100) throw new ApiError(400, 'Limit must be at most 100');
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) throw new ApiError(400, 'Page is too large');
  return { page, limit, offset };
}
