import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';

const OTP_TTL_MS = 5 * 60 * 1000;
const REQUEST_COOLDOWN_MS = 60 * 1000;
const REQUESTS_PER_HOUR = 5;

function nowIso() {
  return new Date().toISOString();
}

export function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function issueOtp(userId: number, type: 'phone' | 'email', destination: string) {
  const recent = db
    .prepare(
      `SELECT created_at FROM otp_verifications
       WHERE destination = ? AND otp_type = ? AND verified_at IS NULL
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(destination, type, REQUESTS_PER_HOUR) as { created_at: string }[];

  if (recent.length >= REQUESTS_PER_HOUR) {
    throw new ApiError(429, 'Too many OTP requests. Try again later.');
  }
  if (recent.length > 0) {
    const last = new Date(recent[0].created_at).getTime();
    if (Date.now() - last < REQUEST_COOLDOWN_MS) {
      throw new ApiError(429, 'Please wait a minute before requesting another OTP.');
    }
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  db.prepare(
    `INSERT INTO otp_verifications (user_id, otp_code, otp_type, destination, expires_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, otp, type, destination, expiresAt);

  // Dev mode: print OTP to console instead of SMS/email delivery
  console.log(`[OTP] ${type} -> ${destination}: ${otp} (expires in 5 min)`);
  return otp;
}

export function verifyOtp(type: 'phone' | 'email', destination: string, code: string) {
  const row = db
    .prepare(
      `SELECT * FROM otp_verifications
       WHERE destination = ? AND otp_type = ? AND verified_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(destination, type) as
    | {
        id: number;
        user_id: number;
        otp_code: string;
        attempts: number;
        max_attempts: number;
        expires_at: string;
      }
    | undefined;

  if (!row) throw new ApiError(400, 'OTP not found. Please request a new one.');
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new ApiError(400, 'OTP expired. Please request a new one.');
  }
  if (row.attempts >= row.max_attempts) {
    throw new ApiError(429, 'Max OTP attempts exceeded. Please request a new one.');
  }

  db.prepare(`UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?`).run(row.id);

  if (row.otp_code !== code) {
    throw new ApiError(400, 'Invalid OTP.');
  }

  db.prepare(`UPDATE otp_verifications SET verified_at = ? WHERE id = ?`).run(nowIso(), row.id);
  return row.user_id;
}
