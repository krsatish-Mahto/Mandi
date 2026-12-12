import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || process.env.SERVER_PORT || 5000),
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_change_me',
  JWT_EXPIRY: process.env.JWT_EXPIRY || '24h',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000',
  DB_PATH: process.env.DB_PATH || './mandi.db',
  UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
};

export default env;
