import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)) });

const nodeEnv = process.env.NODE_ENV || 'development';
const developmentSecret = 'dev_secret_change_me';
const jwtSecret = process.env.JWT_SECRET?.trim();

if (nodeEnv === 'production' && (
  !jwtSecret ||
  jwtSecret === developmentSecret ||
  jwtSecret === 'your_super_secret_jwt_key_change_this_in_production' ||
  Buffer.byteLength(jwtSecret, 'utf8') < 32
)) {
  throw new Error('Production JWT_SECRET must be an explicitly configured random secret of at least 32 bytes.');
}

const env = {
  NODE_ENV: nodeEnv,
  ADMIN_USER_IDS: new Set((process.env.ADMIN_USER_IDS ?? '').split(',').map(id => Number(id.trim()))
    .filter(id => Number.isSafeInteger(id) && id > 0)),
  PORT: Number(process.env.PORT || process.env.SERVER_PORT || 5000),
  JWT_SECRET: jwtSecret ? process.env.JWT_SECRET! : developmentSecret,
  JWT_EXPIRY: process.env.JWT_EXPIRY || '24h',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000',
  DB_PATH: process.env.DB_PATH || './mandi.db',
  UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
};

export default env;
