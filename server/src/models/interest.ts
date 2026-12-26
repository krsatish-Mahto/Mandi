import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';
import { storeNotification } from '../services/notifications.js';
import { requireListing } from './listing.js';
import { getUser } from './user.js';

export function getInterest(id: number, userId?: number) {
  requireListing(id);
  const users = db.prepare(`
    SELECT u.id, u.full_name FROM interests i JOIN users u ON u.id = i.user_id
    WHERE i.listing_id = ? ORDER BY i.created_at DESC, u.id DESC
  `).all(id);
  return { count: users.length, users, interested: users.some(user => user.id === userId) };
}

export function setInterest(id: number, userId: number, interested: boolean) {
  const listing = requireListing(id, interested);
  db.exec('BEGIN IMMEDIATE');
  let publish: (() => void) | undefined;
  try {
    if (interested) {
      if (listing.user_id === userId) throw new ApiError(400, 'You cannot mark your own listing as interested');
      const result = db.prepare('INSERT INTO interests (user_id, listing_id) VALUES (?, ?) ON CONFLICT DO NOTHING')
        .run(userId, id);
      if (result.changes) {
        const name = getUser(userId)?.full_name || 'A member';
        publish = storeNotification(listing.user_id, 'new_interest', id, name + ' is interested in ' + listing.title);
      }
    } else {
      db.prepare('DELETE FROM interests WHERE user_id = ? AND listing_id = ?').run(userId, id);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  publish?.();
  return getInterest(id, userId);
}
