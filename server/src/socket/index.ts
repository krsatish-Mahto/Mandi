import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import env from '../config/env.js';
import { setNotificationIo } from '../services/notifications.js';

export function initializeSocket(server: HttpServer, origins: string[]): void {
  const io = new Server(server, { cors: { origin: origins, credentials: true } });
  setNotificationIo(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as unknown as { sub: number };
      socket.data.userId = Number(payload.sub);
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as number;
    socket.join(`user:${userId}`);
    socket.on('join_conversation', (p: { conversation_id: string | number }) => socket.join(`conversation:${p.conversation_id}`));
    socket.on('leave_conversation', (p: { conversation_id: string | number }) => socket.leave(`conversation:${p.conversation_id}`));
  });
}
