import { z } from 'zod';
import { db } from '../config/db.js';
import { ApiError } from '../middleware/error.js';
import type { pagination } from '../middleware/parameters.js';

export const notificationType = z.enum(['new_comment', 'new_message', 'new_interest', 'listing_expired', 'comment_reply']);
const notification = z.object({
  userId: z.number().int().positive().safe(),
  type: notificationType,
  relatedId: z.number().int().positive().safe().nullable(),
  message: z.string().trim().min(1),
});

export type NotificationType = z.infer<typeof notification>['type'];

export function insertNotification(userId: number, type: NotificationType, relatedId: number | null, message: string) {
  const data = notification.parse({ userId, type, relatedId, message });
  return db.prepare(`
    INSERT INTO notifications (user_id, type, related_id, message)
    VALUES (?, ?, ?, ?) RETURNING *
  `).get(data.userId, data.type, data.relatedId, data.message);
}

export function getUserNotifications(userId: number, { page, limit, offset }: ReturnType<typeof pagination>, type?: NotificationType) {
  const where = type ? 'user_id = ? AND type = ?' : 'user_id = ?';
  const params = type ? [userId, type] : [userId];
  const notifications = db.prepare(`
    SELECT * FROM notifications WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?
  `).all(...params, limit, offset);
  const total = db.prepare('SELECT COUNT(*) AS total FROM notifications WHERE ' + where).get(...params)!.total;
  return { notifications, total, page, limit };
}

export function unreadCount(userId: number) {
  return db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0').get(userId)!.count;
}

export function markAsRead(userId: number, id: number, read = true) {
  const row = db.prepare('UPDATE notifications SET is_read = ? WHERE user_id = ? AND id = ? RETURNING *').get(Number(read), userId, id);
  if (!row) throw new ApiError(404, 'Notification not found');
  return row;
}

export function deleteNotification(userId: number, id: number) {
  const result = db.prepare('DELETE FROM notifications WHERE user_id = ? AND id = ?').run(userId, id);
  if (!result.changes) throw new ApiError(404, 'Notification not found');
}
