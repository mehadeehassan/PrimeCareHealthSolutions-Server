import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';

if ((process.env.NODE_ENV || 'development') !== 'development') {
  throw new Error('The local content database can only run in development mode.');
}

const dbPath = resolve('.local-mongodb/primecare_demo');
await mkdir(dbPath, { recursive: true });

const database = await MongoMemoryServer.create({
  instance: {
    port: 27017,
    dbName: 'primecare_demo',
    dbPath,
    storageEngine: 'wiredTiger',
  },
});

console.log(`Local development MongoDB: ${database.getUri('primecare_demo')}`);
console.log(`Persistent data directory: ${dbPath}`);
console.log('Stop with Ctrl+C. Database files are retained between runs.');

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await database.stop();
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
await new Promise(() => {});
