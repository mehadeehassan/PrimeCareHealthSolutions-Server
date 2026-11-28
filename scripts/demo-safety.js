import 'dotenv/config';
import { parseMongoTarget } from '../Config/MongoTarget.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export function assertLocalDemoEnvironment() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Demo setup is allowed only when NODE_ENV=development.');
  }

  const connectionString = process.env.MONGODB_URL || '';
  let parsed;
  try {
    parsed = parseMongoTarget(connectionString);
  } catch {
    throw new Error('MONGODB_URL must point to a local MongoDB instance for demo setup.');
  }

  if (parsed.isAtlas || parsed.hosts.length !== 1 || !LOCAL_HOSTS.has(parsed.hosts[0])) {
    throw new Error('Demo setup refused: MONGODB_URL must use localhost, 127.0.0.1, or ::1.');
  }

  const databaseName = process.env.DATABASE_NAME || parsed.databaseName || 'primecare';
  if (/prod(uction)?/i.test(databaseName)) {
    throw new Error('Demo setup refused: production-named databases are not allowed.');
  }

  return { databaseName };
}

/**
 * Content migration is a separate, explicit operation from local demo seeding.
 * It must name the intended Atlas database and never infer a target from the
 * driver's default database or a local fallback.
 */
export function assertAtlasMigrationEnvironment() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Atlas content migration is allowed only when NODE_ENV=development.');
  }

  const connectionString = process.env.MONGODB_URL || '';
  let parsed;
  try {
    parsed = parseMongoTarget(connectionString);
  } catch {
    throw new Error('Atlas content migration refused: MONGODB_URL is not a valid MongoDB URI.');
  }

  if (!parsed.isAtlas) {
    throw new Error('Atlas content migration refused: MONGODB_URL must point to a MongoDB Atlas cluster.');
  }

  const databaseName = (process.env.DATABASE_NAME || '').trim();
  if (!databaseName) {
    throw new Error('Atlas content migration refused: set DATABASE_NAME to the intended Atlas database explicitly.');
  }
  if (databaseName !== 'primecare') {
    throw new Error('Atlas content migration refused: DATABASE_NAME must exactly equal primecare.');
  }

  if (parsed.databaseName && parsed.databaseName !== databaseName) {
    throw new Error('Atlas content migration refused: DATABASE_NAME does not match the database path in MONGODB_URL.');
  }

  return { databaseName, host: parsed.hosts[0], hosts: parsed.hosts };
}
