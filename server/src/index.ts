import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import env from './config/env.js';
import { errorHandler } from './middleware/error.js';
import apiRoutes from './routes/api.js';
import { initializeSocket } from './socket/index.js';

const app = express();
const server = http.createServer(app);

const origins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/uploads', express.static(env.UPLOAD_DIR));

app.use('/api', apiRoutes);
app.use(errorHandler);

initializeSocket(server, origins);

server.listen(env.PORT, () => {
  console.log(`[server] listening on http://localhost:${env.PORT}`);
});
