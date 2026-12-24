import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import env from '../config/env.js';

const email = 'demo@mandi.example';

async function seed(): Promise<void> {
  if (env.NODE_ENV !== 'development') {
    throw new Error('The demo seed requires NODE_ENV=development.');
  }

  const password = randomBytes(18).toString('base64url');
  const passwordHash = await bcrypt.hash(password, 10);
  const { db } = await import('../config/db.js');

  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      const account = db.prepare(`
        INSERT INTO users (email, password_hash, full_name, village_name, email_verified, profile_complete)
        VALUES (?, ?, 'Mandi Demo', 'Demo Village', 1, 0)
        ON CONFLICT(email) DO NOTHING
      `).run(email, passwordHash);

      if (account.changes === 0) {
        db.exec('COMMIT');
        console.log(`Demo account ${email} already exists. Seed skipped.`);
        return;
      }

      db.prepare(`
        INSERT INTO listings (user_id, title, description, category, listing_type, price, price_unit, village_name)
        VALUES
          (?, 'Fresh tomatoes', 'Locally grown tomatoes available for pickup.', 'vegetables', 'sell', 30, 'kg', 'Demo Village'),
          (?, 'Wheat seed wanted', 'Looking for wheat seed for the next planting season.', 'seeds', 'buy', NULL, NULL, 'Demo Village')
      `).run(account.lastInsertRowid, account.lastInsertRowid);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }

    console.log(`Created ${email} and two demo listings.`);
    console.log(`Demo password: ${password}`);
  } finally {
    db.close();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
