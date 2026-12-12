import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../config/db.js';
import { signToken } from '../services/jwt.js';
import { issueOtp, verifyOtp } from '../services/otp.js';
import { ApiError, asyncHandler, ok } from '../middleware/error.js';

const phoneRegex = /^[6-9]\d{9}$/;

function publicUser(id: number) {
  const u = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!u) throw new ApiError(404, 'User not found');
  return {
    id: u.id,
    email: u.email,
    phone_number: u.phone_number,
    full_name: u.full_name,
    village_name: u.village_name,
    latitude: u.latitude,
    longitude: u.longitude,
    bio: u.bio,
    profile_picture_url: u.profile_picture_url,
    phone_verified: !!u.phone_verified,
    email_verified: !!u.email_verified,
    profile_complete: !!u.profile_complete,
    created_at: u.created_at,
  };
}

function tokenFor(id: number) {
  const u = db.prepare(`SELECT email, phone_number FROM users WHERE id = ?`).get(id) as {
    email: string | null;
    phone_number: string | null;
  };
  return signToken(id, u.email, u.phone_number);
}

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  full_name: z.string().min(2).max(255),
  phone_number: z.string().regex(phoneRegex, 'Enter a valid 10-digit mobile number').optional(),
  village_name: z.string().min(2).max(255),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const body = registerSchema.parse(req.body);

  const exists = db.prepare(`SELECT id FROM users WHERE email = ?`).get(body.email);
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  if (body.phone_number) {
    const phoneExists = db.prepare(`SELECT id FROM users WHERE phone_number = ?`).get(body.phone_number);
    if (phoneExists) throw new ApiError(409, 'An account with this phone number already exists');
  }

  const hash = await bcrypt.hash(body.password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, phone_number, village_name, latitude, longitude, email_verified, profile_complete)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)`
    )
    .run(body.email, hash, body.full_name, body.phone_number ?? null, body.village_name, body.latitude ?? null, body.longitude ?? null);

  const id = Number(result.lastInsertRowid);
  ok(res, { token: tokenFor(id), user: publicUser(id) }, 'Registered successfully', 201);
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const body = loginSchema.parse(req.body);
  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(body.email) as
    | { id: number; password_hash: string | null; is_active: number }
    | undefined;

  if (!user || !user.password_hash) throw new ApiError(401, 'Invalid email or password');
  if (!user.is_active) throw new ApiError(403, 'Account is deactivated');

  const match = await bcrypt.compare(body.password, user.password_hash);
  if (!match) throw new ApiError(401, 'Invalid email or password');

  db.prepare(`UPDATE users SET last_login = ? WHERE id = ?`).run(new Date().toISOString(), user.id);
  ok(res, { token: tokenFor(user.id), user: publicUser(user.id) }, 'Logged in');
});

const phoneRequestSchema = z.object({ phone_number: z.string().regex(phoneRegex, 'Enter a valid 10-digit mobile number') });

export const phoneRequestOtp = asyncHandler(async (req: Request, res: Response) => {
  const { phone_number } = phoneRequestSchema.parse(req.body);
  let user = db.prepare(`SELECT id FROM users WHERE phone_number = ?`).get(phone_number) as { id: number } | undefined;
  if (!user) {
    const result = db
      .prepare(`INSERT INTO users (phone_number, phone_verified) VALUES (?, 0)`)
      .run(phone_number);
    user = { id: Number(result.lastInsertRowid) };
  }
  await issueOtp(user.id, 'phone', phone_number);
  ok(res, null, 'OTP sent to your mobile number');
});

const otpVerifySchema = z.object({
  code: z.string().length(6),
  type: z.enum(['phone', 'email']),
  destination: z.string().min(3),
});

export const verifyOtpLogin = asyncHandler(async (req: Request, res: Response) => {
  const { code, type, destination } = otpVerifySchema.parse(req.body);
  const userId = verifyOtp(type, destination, code);

  const field = type === 'phone' ? 'phone_verified' : 'email_verified';
  db.prepare(`UPDATE users SET ${field} = 1, last_login = ? WHERE id = ?`).run(new Date().toISOString(), userId);
  ok(res, { token: tokenFor(userId), user: publicUser(userId) }, 'Verified');
});

const emailRequestSchema = z.object({ email: z.string().email() });

export const emailRequestOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email } = emailRequestSchema.parse(req.body);
  let user = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: number } | undefined;
  if (!user) {
    const result = db.prepare(`INSERT INTO users (email) VALUES (?)`).run(email);
    user = { id: Number(result.lastInsertRowid) };
  }
  await issueOtp(user.id, 'email', email);
  ok(res, null, 'OTP sent to your email');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  ok(res, publicUser(req.user!.id));
});

export const refreshToken = asyncHandler(async (req: Request, res: Response) => {
  ok(res, { token: tokenFor(req.user!.id) }, 'Token refreshed');
});

export { publicUser };
