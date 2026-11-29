import 'dotenv/config';
import { createHash } from 'node:crypto';
import { chmod, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import mongodb from 'mongodb';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';
import { connectDatabase, disconnectDatabase, mongoose } from '../Config/Database.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const { EJSON } = mongodb.BSON;
const backendRoot = resolve(scriptDir, '..');
const outputArg = process.argv.find((arg) => arg.startsWith('--output-dir='));
const outputDir = resolve(outputArg?.slice('--output-dir='.length) || '');
const createdAt = new Date();
const timestamp = createdAt.toISOString().replace(/[:.]/g, '-');
const file = `primecare-atlas-primecare-backup-pre-translations-${timestamp}.json.gz`;
const manifestFile = `${file}.manifest.json`;
let target;

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

if (!outputArg || !outputDir || outputDir === backendRoot || outputDir.startsWith(`${backendRoot}/`)) {
  console.error('Atlas backup requires --output-dir pointing outside the repository.');
  process.exitCode = 1;
} else {
  try {
    target = assertAtlasMigrationEnvironment();
    const connection = await connectDatabase();
    if (connection.name !== 'primecare' || connection.name !== target.databaseName) {
      throw new Error('Connected database name does not match the explicitly requested primecare target.');
    }

    await mkdir(outputDir, { recursive: true, mode: 0o700 });
    await chmod(outputDir, 0o700);
    const db = mongoose.connection.db;
    const infos = await db.listCollections({}, { nameOnly: false }).toArray();
    const collections = [];
    const counts = {};
    for (const info of infos) {
      let documents = [];
      let indexes = [];
      if (info.type === 'collection') {
        const collection = db.collection(info.name);
        documents = await collection.find({}).toArray();
        indexes = await collection.listIndexes().toArray();
      }
      counts[info.name] = documents.length;
      collections.push({
        name: info.name,
        type: info.type,
        options: info.options || {},
        indexes,
        documents,
      });
    }

    const snapshot = {
      version: 1,
      database: connection.name,
      createdAt,
      collections,
    };
    const compressed = gzipSync(Buffer.from(EJSON.stringify(snapshot, { relaxed: false })), {
      level: 9,
    });
    const backupPath = resolve(outputDir, file);
    const manifestPath = resolve(outputDir, manifestFile);
    await writeFile(backupPath, compressed, { flag: 'wx', mode: 0o600 });
    await chmod(backupPath, 0o600);

    const decoded = EJSON.parse(gunzipSync(await readFile(backupPath)).toString('utf8'));
    const verifiedCounts = Object.fromEntries(
      decoded.collections.map((collection) => [collection.name, collection.documents.length]),
    );
    if (
      decoded.database !== connection.name ||
      JSON.stringify(verifiedCounts) !== JSON.stringify(counts)
    ) {
      throw new Error('The compressed Atlas backup failed its read-back verification.');
    }

    const manifest = {
      database: connection.name,
      hosts: target.hosts,
      createdAt: createdAt.toISOString(),
      file,
      sha256: sha256(compressed),
      collections: counts,
      collectionCount: collections.length,
      recordCount: Object.values(counts).reduce((sum, count) => sum + count, 0),
      format: 'gzip-compressed MongoDB Extended JSON with collection options and indexes',
    };
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, {
      flag: 'wx',
      mode: 0o600,
    });
    await chmod(manifestPath, 0o600);

    const [backupInfo, manifestInfo] = await Promise.all([stat(backupPath), stat(manifestPath)]);
    if ((backupInfo.mode & 0o077) || (manifestInfo.mode & 0o077)) {
      throw new Error('Backup artifacts are not private.');
    }
    console.log(JSON.stringify({
      database: connection.name,
      file,
      manifestFile,
      collectionCount: manifest.collectionCount,
      recordCount: manifest.recordCount,
      sha256: manifest.sha256,
      permissions: '0600',
      verified: true,
    }, null, 2));
  } catch (error) {
    console.error(target
      ? `Atlas backup failed after target validation: ${error?.message || 'details unavailable.'}`
      : `Atlas backup refused safely: ${error?.message || 'target validation failed.'}`);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase().catch(() => {});
  }
}
