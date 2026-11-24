import fs from 'node:fs';
import path from 'node:path';

function loadNearestEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      try {
        process.loadEnvFile(envPath);
      } catch {
        // Ignore malformed or unreadable .env files in restricted environments
      }
      break;
    }
  }
}

loadNearestEnv();

const isProd = process.env.NODE_ENV === 'production';
const rawSecret = process.env.ADMIN_SECRET?.trim() ?? '';

if (isProd && (!rawSecret || rawSecret === 'change-me-to-a-strong-random-secret')) {
  throw new Error('ADMIN_SECRET must be set to a strong unique secret in production.');
}

const dataDir = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || path.join(dataDir, 'uploads'));

export const config = {
  isProd,
  port: Number(process.env.PORT || 3100),
  host: process.env.HOST || '127.0.0.1',
  dataDir,
  uploadDir,
  adminSecret: rawSecret || 'viikly-dev-secret-change-in-prod',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
