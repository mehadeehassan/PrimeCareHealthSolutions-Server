import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';
import { connectDatabase, disconnectDatabase, mongoose } from '../Config/Database.js';
import { Role } from '../Models/RoleModel.js';
import { Translation } from '../Models/TranslationModel.js';
import { validateTranslationUpdate } from '../Validation/TranslationValidation.js';

const apply = process.argv.includes('--apply');
const sourceDirArg = process.argv.find((arg) => arg.startsWith('--source-dir='));
const backupArg = process.argv.find((arg) => arg.startsWith('--backup-manifest='));
const sourceDir = sourceDirArg ? resolve(sourceDirArg.slice('--source-dir='.length)) : '';
const backupManifestPath = backupArg
  ? resolve(backupArg.slice('--backup-manifest='.length))
  : '';
const CATALOG_KEY = 'messages';
const ROLE_PERMISSIONS = ['translations.view', 'translations.update'];

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

async function validateBackup() {
  if (!backupManifestPath) {
    throw new Error('Production writes require --backup-manifest=<private-backup-manifest.json>.');
  }
  const manifest = JSON.parse(await readFile(backupManifestPath, 'utf8'));
  if (manifest.database !== 'primecare' || !Array.isArray(manifest.hosts)) {
    throw new Error('The backup manifest does not identify the primecare Atlas database.');
  }
  const backupPath = resolve(dirname(backupManifestPath), manifest.file);
  const fileInfo = await stat(backupPath);
  if ((fileInfo.mode & 0o077) !== 0) {
    throw new Error('The Atlas backup must remain private (permissions 0600 or stricter).');
  }
  const backup = await readFile(backupPath);
  if (hash(backup) !== manifest.sha256) {
    throw new Error('The Atlas backup checksum does not match its manifest.');
  }
  const count = Object.values(manifest.collections || {}).reduce((sum, value) => sum + value, 0);
  if (count !== manifest.recordCount) {
    throw new Error('The Atlas backup collection counts do not match its manifest.');
  }
}

async function loadSource() {
  if (!sourceDir) {
    throw new Error('Provide --source-dir=<directory containing en.json and bn.json>.');
  }
  const enRaw = await readFile(resolve(sourceDir, 'en.json'), 'utf8');
  const bnRaw = await readFile(resolve(sourceDir, 'bn.json'), 'utf8');
  const messages = { en: JSON.parse(enRaw), bn: JSON.parse(bnRaw) };
  const validation = validateTranslationUpdate({ messages });
  if (validation.error) throw new Error(`Translation source validation failed: ${validation.error}`);
  return {
    messages,
    sourceHash: hash(`${hash(enRaw)}:${hash(bnRaw)}`),
    messageCount: validation.messageCount,
  };
}

let target;
try {
  target = assertAtlasMigrationEnvironment();
  const source = await loadSource();
  if (apply) await validateBackup();

  const connection = await connectDatabase();
  if (connection.name !== 'primecare' || connection.name !== target.databaseName) {
    throw new Error('Connected database name does not match the explicitly requested primecare target.');
  }

  const [existing, adminRole] = await Promise.all([
    Translation.findOne({ key: CATALOG_KEY }).lean(),
    Role.findOne({ name: 'admin' }).select('permissions').lean(),
  ]);
  if (!adminRole) throw new Error('The existing Admin role is missing; migration refused.');
  if (existing) {
    const currentValidation = validateTranslationUpdate({ messages: existing.messages });
    if (currentValidation.error) {
      throw new Error('An existing translation catalog is invalid; it was preserved for manual review.');
    }
  }

  const missingPermissions = ROLE_PERMISSIONS.filter(
    (permission) => !adminRole.permissions?.includes(permission),
  );
  if (!apply) {
    console.log(JSON.stringify({
      database: connection.name,
      mode: 'dry-run',
      catalog: existing ? 'preserved-existing' : 'would-insert',
      sourceHash: source.sourceHash,
      messageCount: source.messageCount,
      adminPermissionsToAdd: missingPermissions,
    }, null, 2));
  } else {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (!existing) {
          await Translation.updateOne(
            { key: CATALOG_KEY },
            {
              $setOnInsert: {
                key: CATALOG_KEY,
                messages: source.messages,
                sourceHash: source.sourceHash,
                updatedBy: 'translation-migration',
              },
            },
            { upsert: true, session },
          );
        }
        await Role.updateOne(
          { name: 'admin' },
          { $addToSet: { permissions: { $each: ROLE_PERMISSIONS } } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    const migrated = await Translation.findOne({ key: CATALOG_KEY }).lean();
    const verified = validateTranslationUpdate({ messages: migrated?.messages });
    if (!migrated || verified.error) {
      throw new Error('The stored translation catalog failed post-migration validation.');
    }
    const updatedRole = await Role.findOne({ name: 'admin' }).select('permissions').lean();
    const remainingPermissions = ROLE_PERMISSIONS.filter(
      (permission) => !updatedRole?.permissions?.includes(permission),
    );
    if (remainingPermissions.length) throw new Error('Admin translation permissions were not verified.');

    console.log(JSON.stringify({
      database: connection.name,
      mode: 'applied',
      catalog: existing ? 'preserved-existing' : 'inserted',
      sourceHash: source.sourceHash,
      adminPermissionsAdded: missingPermissions,
      localeCount: Object.keys(migrated.messages).length,
      messageCount: verified.messageCount,
      keyShapeValid: true,
    }, null, 2));
  }
} catch (error) {
  console.error(target
    ? `Translation migration failed after target validation: ${error?.message || 'details unavailable.'}`
    : `Translation migration refused safely: ${error?.message || 'target validation failed.'}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch(() => {});
}
