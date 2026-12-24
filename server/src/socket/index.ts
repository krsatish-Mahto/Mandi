import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { tokenHash, verifyToken } from '../services/jwt.js';
import { setNotificationIo } from '../services/notifications.js';

let socketServer: Server | undefined;

export function disconnectTokenSockets(token: string): void {
  socketServer?.in(`token:${tokenHash(token)}`).disconnectSockets(true);
}

export function initializeSocket(server: HttpServer, origins: string[]): void {
  const io = new Server(server, { cors: { origin: origins, credentials: true } });
  socketServer = io;
  setNotificationIo(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (typeof token !== 'string' || !token) return next(new Error('Authentication required'));
    try {
      const user = verifyToken(token);
      socket.data.userId = user.id;
      socket.data.tokenHash = tokenHash(token);
      socket.data.expiresAt = user.expiresAt;
      next();
    } catch {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as number;
    socket.join(`user:${userId}`);
    socket.join(`token:${socket.data.tokenHash}`);
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;
    const expireSession = () => {
      const remaining = socket.data.expiresAt * 1000 - Date.now();
      if (remaining <= 0) {
        socket.disconnect(true);
        return;
      }
      expiryTimer = setTimeout(expireSession, Math.min(remaining, 2_147_483_647));
      expiryTimer.unref();
    };
    socket.on('disconnect', () => clearTimeout(expiryTimer));
    expireSession();
    socket.on('join_conversation', (p: { conversation_id: string | number }) => socket.join(`conversation:${p.conversation_id}`));
    socket.on('leave_conversation', (p: { conversation_id: string | number }) => socket.leave(`conversation:${p.conversation_id}`));
  });
}
