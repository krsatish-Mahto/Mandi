import { db } from '../config/db.js';

export function findUserById(id: number): Record<string, unknown> | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}
