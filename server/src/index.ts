import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import env from './config/env.js';
import './config/db.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';
import { upload } from './middleware/upload.js';
import { setNotificationIo } from './services/notifications.js';
import { register, login, phoneRequestOtp, emailRequestOtp, verifyOtpLogin, me, refreshToken } from './controllers/auth.controller.js';
import { getUserListings } from './controllers/users.controller.js';

const app = express();
const server = http.createServer(app);

const origins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/uploads', express.static(env.UPLOAD_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'OK', data: { status: 'up', env: env.NODE_ENV, time: new Date().toISOString() } });
});

app.post('/api/auth/register', register);
app.post('/api/auth/login', login);
app.post('/api/auth/otp/request/phone', phoneRequestOtp);
app.post('/api/auth/otp/request/email', emailRequestOtp);
app.post('/api/auth/otp/verify', verifyOtpLogin);
app.get('/api/auth/me', requireAuth, me);
app.post('/api/auth/refresh', requireAuth, refreshToken);

app.post('/api/uploads', requireAuth, upload.array('images', 5), (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  res.status(201).json({
    success: true,
    message: 'Uploaded',
    data: files.map((f) => `/uploads/${f.filename}`),
  });
});

app.get('/api/users/:id/listings', getUserListings);

app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found', data: null, error: null });
});
app.use(errorHandler);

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

server.listen(env.PORT, () => {
  console.log(`[server] listening on http://localhost:${env.PORT}`);
});
