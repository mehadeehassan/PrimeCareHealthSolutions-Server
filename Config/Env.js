// Environment configuration. Load the backend's .env file relative to this
// module so startup works even when the process is launched from another cwd.
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const requiredVariables = ['MONGODB_URL', 'DATABASE_NAME', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'];

export function validateEnv() {
  const missingVariables = requiredVariables.filter(
    (name) => typeof process.env[name] !== 'string' || process.env[name].trim() === '',
  );

  if (missingVariables.length) {
    throw new Error(
      `Missing required environment variable(s): ${missingVariables.join(', ')}. See backend/.env.example.`,
    );
  }

  if (Buffer.byteLength(process.env.BETTER_AUTH_SECRET, 'utf8') < 32) {
    throw new Error('BETTER_AUTH_SECRET must be at least 32 characters long.');
  }
}

if (!process.env.VERCEL) {
  validateEnv();
}

function listFromEnv(value, fallback = []) {
  if (typeof value !== 'string' || value.trim() === '') return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const corsOrigins = listFromEnv(process.env.CORS_ORIGINS, [
  'http://localhost:3000',
  'http://localhost:5000',
]);

export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get isProduction() {
    return env.nodeEnv === 'production';
  },
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get mongodbUrl() {
    return process.env.MONGODB_URL;
  },
  get databaseName() {
    const value = process.env.DATABASE_NAME?.trim();
    if (!value) throw new Error('DATABASE_NAME must name the MongoDB database explicitly.');
    return value;
  },
  get betterAuthSecret() {
    return process.env.BETTER_AUTH_SECRET;
  },
  get betterAuthUrl() {
    return process.env.BETTER_AUTH_URL;
  },
  get corsOrigins() {
    return corsOrigins;
  },
  get trustedOrigins() {
    return [...new Set([env.betterAuthUrl, ...corsOrigins])];
  },
  get trustProxy() {
    const value = Number(process.env.TRUST_PROXY);
    if (Number.isFinite(value) && value > 0) return value;
    return process.env.VERCEL === '1' ? 1 : false;
  },
  get allowBootstrapSignup() {
    return process.env.ALLOW_BOOTSTRAP_SIGNUP === 'true';
  },
  get cloudinary() {
    return {
      cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      apiKey: process.env.CLOUDINARY_API_KEY || '',
      apiSecret: process.env.CLOUDINARY_API_SECRET || '',
      folder: process.env.CLOUDINARY_FOLDER || 'primecare',
    };
  },
  get isCloudinaryConfigured() {
    const config = env.cloudinary;
    return Boolean(config.cloudName && config.apiKey && config.apiSecret);
  },
};
