import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../config/db.js';
import { getUser, getUserByEmail, serializeOwnUser } from '../models/user.js';
import { revokeToken, signToken } from '../services/jwt.js';
import { disconnectTokenSockets } from '../socket/index.js';
import { ApiError, asyncHandler, ok } from '../middleware/error.js';

function publicUser(id: number) {
  const u = getUser(id);
  if (!u) throw new ApiError(404, 'User not found');
  return serializeOwnUser(u);
}

function tokenFor(id: number) {
  const u = getUser(id);
  if (!u) throw new ApiError(404, 'User not found');
  return signToken(id, u.email, u.phone_number);
}

const registerSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string()
    .refine((value) => Array.from(value).length >= 8, 'Password must be at least 8 characters')
    .refine((value) => value.trim().length > 0, 'Password cannot contain only whitespace')
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes'),
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const body = registerSchema.parse(req.body);

  const email = body.email.toLowerCase();
  const exists = getUserByEmail(email);
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  const hash = await bcrypt.hash(body.password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash)
       SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = ? COLLATE NOCASE)`
    )
    .run(email, hash, email);
  if (result.changes === 0) throw new ApiError(409, 'An account with this email already exists');

  const id = Number(result.lastInsertRowid);
  ok(res, { token: tokenFor(id), user: publicUser(id) }, 'Registered successfully', 201);
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const body = loginSchema.parse(req.body);
  const user = getUserByEmail(body.email);

  if (!user || !user.password_hash) throw new ApiError(401, 'Invalid email or password');
  if (!user.is_active) throw new ApiError(403, 'Account is deactivated');

  const match = await bcrypt.compare(body.password, user.password_hash);
  if (!match) throw new ApiError(401, 'Invalid email or password');

  db.prepare(`UPDATE users SET last_login = ? WHERE id = ?`).run(new Date().toISOString(), user.id);
  ok(res, { token: tokenFor(user.id), user: publicUser(user.id) }, 'Logged in');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  ok(res, publicUser(req.user!.id));
});

export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  const current = req.authToken!;
  const token = tokenFor(req.user!.id);
  if (!revokeToken(current.value, current.expiresAt)) throw new ApiError(401, 'Invalid or expired token');
  disconnectTokenSockets(current.value);
  ok(res, { token }, 'Token refreshed');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const current = req.authToken!;
  revokeToken(current.value, current.expiresAt);
  disconnectTokenSockets(current.value);
  ok(res, null, 'Logged out');
});

export { publicUser };
