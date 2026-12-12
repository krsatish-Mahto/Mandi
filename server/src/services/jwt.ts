import jwt from 'jsonwebtoken';
import env from '../config/env.js';

export function signToken(userId: number, email: string | null, phone: string | null): string {
  return jwt.sign({ sub: userId, email, phone_number: phone }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRY as jwt.SignOptions['expiresIn'],
  });
}
