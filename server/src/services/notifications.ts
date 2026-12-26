import { unreadCount, insertNotification, type NotificationType } from '../models/notification.js';
import type { Server } from 'socket.io';

let io: Server | null = null;

export function setNotificationIo(server: Server) {
  io = server;
}

export function storeNotification(userId: number, type: NotificationType, relatedId: number | null, message: string) {
  const notification = insertNotification(userId, type, relatedId, message);
  return () => {
    io?.to('user:' + userId).emit('new_notification', notification);
    publishUnreadCount(userId);
  };
}

export function createNotification(userId: number, type: NotificationType, relatedId: number | null, message: string) {
  const publish = storeNotification(userId, type, relatedId, message);
  publish();
}

export function publishUnreadCount(userId: number) {
  io?.to('user:' + userId).emit('notification_count_update', { count: unreadCount(userId) });
}

export function publishRead(userId: number, id: number, read: boolean) {
  io?.to('user:' + userId).emit('notification_read', { id, read });
  publishUnreadCount(userId);
}
