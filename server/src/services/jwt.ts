import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import env from '../config/env.js';
import { db } from '../config/db.js';

export interface AuthToken {
  id: number;
  email: string | null;
  phone_number: string | null;
  expiresAt: number;
}

export function signToken(userId: number, email: string | null, phone: string | null): string {
  return jwt.sign({ sub: userId, email, phone_number: phone }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRY as jwt.SignOptions['expiresIn'],
    jwtid: randomUUID(),
  });
}

export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Decode only after checking the signature, algorithm and expiry.
function decodeVerifiedToken(token: string): { id: number; expiresAt: number } {
  const signature = token.split('.')[2];
  if (!signature || Buffer.from(signature, 'base64url').toString('base64url') !== signature) {
    throw new Error('Invalid token signature encoding');
  }
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || typeof payload.exp !== 'number' || !Number.isSafeInteger(payload.exp)) {
    throw new Error('Invalid token claims');
  }
  const subject = payload.sub;
  if ((typeof subject !== 'number' && (typeof subject !== 'string' || !/^[1-9]\d*$/.test(subject))) ||
      !Number.isSafeInteger(Number(subject)) || Number(subject) <= 0) {
    throw new Error('Invalid token subject');
  }
  return { id: Number(subject), expiresAt: payload.exp };
}

export function verifyToken(token: string): AuthToken {
  const { id, expiresAt } = decodeVerifiedToken(token);
  if (db.prepare('SELECT 1 FROM revoked_tokens WHERE token_hash = ?').get(tokenHash(token))) {
    throw new Error('Revoked token');
  }
  const user = db.prepare('SELECT email, phone_number FROM users WHERE id = ? AND is_active = 1 AND email IS NOT NULL AND password_hash IS NOT NULL').get(id) as
    { email: string | null; phone_number: string | null } | undefined;
  if (!user) throw new Error('Inactive or missing account');
  return { id, ...user, expiresAt };
}

export function revokeToken(token: string, expiresAt: number): boolean {
  db.prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?').run(Math.floor(Date.now() / 1000));
  return db.prepare('INSERT INTO revoked_tokens (token_hash, expires_at) VALUES (?, ?) ON CONFLICT(token_hash) DO NOTHING')
    .run(tokenHash(token), expiresAt).changes === 1;
}
