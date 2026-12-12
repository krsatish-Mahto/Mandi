import { db } from '../config/db.js';
import type { Server } from 'socket.io';

let io: Server | null = null;

export function setNotificationIo(server: Server) {
  io = server;
}

export type NotificationType = 'new_comment' | 'new_message' | 'new_interest' | 'listing_expired' | 'comment_reply';

export function createNotification(userId: number, type: NotificationType, relatedId: number | null, message: string) {
  const result = db
    .prepare(`INSERT INTO notifications (user_id, type, related_id, message) VALUES (?, ?, ?, ?)`)
    .run(userId, type, relatedId, message);
  const notification = db
    .prepare(`SELECT * FROM notifications WHERE id = ?`)
    .get(result.lastInsertRowid);
  io?.to(`user:${userId}`).emit('new_notification', notification);
  return notification;
}
