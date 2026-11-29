import 'dotenv/config';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { MongoClient } from 'mongodb';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../Config/Env.js';

const DATABASE_NAME = 'primecare';
const CLOUDINARY_ROOT = 'primecare';
const execFileAsync = promisify(execFile);
const CONTENT_COLLECTIONS = [
  'doctors',
  'departments',
  'testcategories',
  'tests',
  'services',
  'galleries',
  'testimonials',
  'faqs',
  'pages',
  'homepages',
  'settings',
];
const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const frontendPublic = resolve(backendRoot, '../frontend/public');
const sourcePath = resolve(backendRoot, 'data/primecare-site-content.json');
const manifestPath = resolve(backendRoot, 'data/media-migration-manifest.json');
const apply = process.argv.includes('--apply');
const backupManifestIndex = process.argv.indexOf('--backup-manifest');
const backupManifestPath = backupManifestIndex >= 0
  ? resolve(process.argv[backupManifestIndex + 1] || '')
  : '';

function hash(data, algorithm = 'sha256') {
  return createHash(algorithm).update(data).digest('hex');
}

function assertSafeSourcePath(url, label) {
  if (!url.startsWith('/images/') || url.startsWith('//')) {
    throw new Error(`${label} uses an unsupported local asset path.`);
  }
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(url.slice(1));
  } catch {
    throw new Error(`${label} contains an invalid encoded image path.`);
  }
  const file = resolve(frontendPublic, decodedPath);
  if (!file.startsWith(`${frontendPublic}${sep}`)) {
    throw new Error(`${label} image path escapes frontend/public.`);
  }
  return file;
}

function assertImageFile(file, data) {
  const extension = extname(file).toLowerCase();
  const valid =
    (['.jpg', '.jpeg'].includes(extension) && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) ||
    (extension === '.png' && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (extension === '.webp' && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') ||
    (extension === '.svg' && /<svg(?:\s|>)/i.test(data.toString('utf8', 0, Math.min(data.length, 8192))));
  if (!valid) throw new Error(`Unsupported or invalid image file: ${file}`);
}

function imageFolderForFile(file, preferredFolder) {
  if (preferredFolder) return preferredFolder;
  const relative = resolve(file).slice(frontendPublic.length + 1).split(sep);
  const imageIndex = relative.indexOf('images');
  const parts = imageIndex >= 0 ? relative.slice(imageIndex + 1) : relative;
  let folder = parts[0] === 'primecare' ? parts[1] : 'site';
  if (folder === 'facilities' || !folder || folder === 'logo.svg') folder = 'site';
  if (folder === 'test-categories') folder = 'tests';
  if (!/^[a-z0-9-]+$/i.test(folder)) throw new Error(`Invalid Cloudinary folder for ${file}.`);
  return folder;
}

function folderForReference(path, file) {
  const parts = path.split(/[.[\]]+/).filter(Boolean);
  if (parts.includes('healthPackages')) return 'packages';
  const collection = parts[0] === 'source' ? parts[1] : parts[0];
  const folders = {
    doctors: 'doctors',
    departments: 'departments',
    testcategories: 'tests',
    testCategories: 'tests',
    tests: 'tests',
    services: 'services',
    galleries: 'gallery',
    gallery: 'gallery',
    testimonials: 'testimonials',
    homepage: 'homepage',
    homepages: 'homepage',
    settings: 'site',
    pages: 'site',
  };
  return folders[collection] || imageFolderForFile(file);
}

function publicIdForFile(file, folder) {
  const name = basename(file, extname(file))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!name) throw new Error(`Could not create a stable Cloudinary id for ${file}.`);
  return `${CLOUDINARY_ROOT}/${folder}/${name}`;
}

function trackLocalReference(map, url, file, path, source) {
  const entry = map.get(url) || {
    file,
    sourceCount: 0,
    databaseCount: 0,
    folderCounts: {},
  };
  entry[source ? 'sourceCount' : 'databaseCount'] += 1;
  const folder = folderForReference(path, file);
  entry.folderCounts[folder] = (entry.folderCounts[folder] || 0) + 1;
  map.set(url, entry);
}

function walkImages(value, visit, path = '') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkImages(item, visit, path ? `${path}.${index}` : String(index)));
    return;
  }
  if (!value || typeof value !== 'object' || value instanceof Date || value._bsontype || Buffer.isBuffer(value)) {
    return;
  }
  if (typeof value.url === 'string' && Object.hasOwn(value, 'publicId') && value.url) {
    visit(value, path);
  }
  for (const [key, child] of Object.entries(value)) {
    walkImages(child, visit, path ? `${path}.${key}` : key);
  }
}

function validateCloudinaryReference(image, label) {
  let url;
  try {
    url = new URL(image.url);
  } catch {
    throw new Error(`${label} has an invalid image URL.`);
  }
  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'res.cloudinary.com' ||
    url.pathname.split('/')[1] !== env.cloudinary.cloudName ||
    typeof image.publicId !== 'string' ||
    !image.publicId.startsWith(`${CLOUDINARY_ROOT}/`)
  ) {
    throw new Error(`${label} is not a secure PrimeCare Cloudinary image reference.`);
  }
}

async function loadAndValidateBackup() {
  if (!backupManifestPath) {
    throw new Error('Production writes require --backup-manifest <protected-backup-manifest.json>.');
  }
  const backupManifest = JSON.parse(await readFile(backupManifestPath, 'utf8'));
  if (backupManifest.database !== DATABASE_NAME || !Array.isArray(backupManifest.hosts)) {
    throw new Error('The supplied backup manifest does not identify the primecare production database.');
  }
  const backupFile = resolve(dirname(backupManifestPath), backupManifest.file);
  const fileStat = await stat(backupFile);
  if ((fileStat.mode & 0o077) !== 0) {
    throw new Error('The Atlas backup must remain private (permissions 0600 or stricter).');
  }
  const compressed = await readFile(backupFile);
  if (hash(compressed) !== backupManifest.sha256) {
    throw new Error('The Atlas backup checksum does not match its manifest.');
  }
  const backup = JSON.parse(gunzipSync(compressed).toString('utf8'));
  if (!backup || typeof backup !== 'object') {
    throw new Error('The Atlas backup is not a readable JSON export.');
  }
  const recordCount = Object.values(backupManifest.collections || {})
    .reduce((sum, count) => sum + count, 0);
  if (recordCount !== backupManifest.recordCount) {
    throw new Error('The Atlas backup collection counts do not match its manifest.');
  }
  return {
    manifest: backupManifest,
    file: backupFile,
    compressedBytes: compressed.length,
  };
}

async function listCloudinaryAssets() {
  const assets = [];
  let nextCursor;
  do {
    const result = await cloudinary.api.resources({
      resource_type: 'image',
      type: 'upload',
      prefix: `${CLOUDINARY_ROOT}/`,
      max_results: 500,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    });
    assets.push(...result.resources);
    nextCursor = result.next_cursor;
  } while (nextCursor);
  return assets;
}

async function getCloudinaryAsset(publicId) {
  try {
    return await cloudinary.api.resource(publicId, { resource_type: 'image', type: 'upload' });
  } catch (error) {
    if (error?.http_code === 404 || error?.error?.http_code === 404) return null;
    throw error;
  }
}

async function cloudinaryAssetMatches(asset, candidate) {
  if (asset.etag?.toLowerCase() === candidate.md5) return true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(asset.secure_url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Cloudinary verification returned ${response.status}.`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return hash(bytes) === hash(candidate.uploadData);
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyDelivery(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { method: 'HEAD', signal: controller.signal });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
      throw new Error(`Cloudinary delivery check returned ${response.status} for an image URL.`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function runLimited(items, limit, task) {
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      await task(items[index], index);
    }
  });
  await Promise.all(workers);
}

async function checkTarget(client, backup) {
  if (env.databaseName !== DATABASE_NAME) {
    throw new Error(`Configured database is ${env.databaseName}, not ${DATABASE_NAME}.`);
  }
  if (!env.isCloudinaryConfigured || env.cloudinary.folder !== CLOUDINARY_ROOT) {
    throw new Error('Cloudinary credentials or the primecare folder are not configured.');
  }
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
  await client.connect();
  const hello = await client.db(DATABASE_NAME).admin().command({ hello: 1 });
  const actualHosts = (hello.hosts || [])
    .map((host) => host.split(':')[0].toLowerCase())
    .sort();
  const backupHosts = backup.manifest.hosts.map((host) => host.toLowerCase()).sort();
  if (
    actualHosts.length !== backupHosts.length ||
    actualHosts.some((host, index) => host !== backupHosts[index])
  ) {
    throw new Error('Connected Atlas hosts do not match the protected production backup target.');
  }
  return client.db(DATABASE_NAME);
}

async function rasterizeSvg(file, temporaryDirectory) {
  const source = await readFile(file, 'utf8');
  if (/<(?:script|foreignObject)\b|(?:href|xlink:href)\s*=\s*["'](?:https?:|\/\/|data:)/i.test(source)) {
    throw new Error(`SVG contains active or external content and requires manual review: ${file}`);
  }
  const openingTag = source.match(/<svg\b[^>]*>/i)?.[0];
  if (!openingTag) throw new Error(`SVG root element was not found: ${file}`);
  let highResolutionTag = openingTag;
  for (const [attribute, value] of [['width', '960'], ['height', '224']]) {
    const attributePattern = new RegExp(`\\b${attribute}\\s*=\\s*(["']).*?\\1`, 'i');
    highResolutionTag = attributePattern.test(highResolutionTag)
      ? highResolutionTag.replace(attributePattern, `${attribute}="${value}"`)
      : highResolutionTag.replace(/>$/, ` ${attribute}="${value}">`);
  }
  const rasterSource = join(temporaryDirectory, 'primecare-logo.svg');
  const rasterOutput = join(temporaryDirectory, 'primecare-logo.png');
  await writeFile(rasterSource, source.replace(openingTag, highResolutionTag), { mode: 0o600 });
  try {
    await execFileAsync('sips', ['-s', 'format', 'png', rasterSource, '--out', rasterOutput]);
  } catch {
    throw new Error(`Could not rasterize SVG with the system image converter: ${file}`);
  }
  const data = await readFile(rasterOutput);
  assertImageFile(rasterOutput, data);
  return { file: rasterOutput, data };
}

async function main() {
  if (process.argv.some((arg) => arg.startsWith('--') && !['--apply', '--backup-manifest'].includes(arg))) {
    throw new Error('Supported options are --apply and --backup-manifest <path>.');
  }
  if (backupManifestIndex >= 0 && !backupManifestPath) {
    throw new Error('--backup-manifest requires a file path.');
  }
  const client = new MongoClient(env.mongodbUrl, {
    maxPoolSize: 2,
    minPoolSize: 0,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
  });
  let temporaryDirectory;
  try {
    const backup = await loadAndValidateBackup();
    const db = await checkTarget(client, backup);
    const collectionNames = new Set(
      (await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name),
    );
    const missingCollections = CONTENT_COLLECTIONS.filter((name) => !collectionNames.has(name));
    if (missingCollections.length) {
      throw new Error(`Expected production content collections are missing: ${missingCollections.join(', ')}.`);
    }

    const source = JSON.parse(await readFile(sourcePath, 'utf8'));
    const sourceUrls = new Map();
    const sourceRemoteReferences = [];
    const remoteReferences = [];
    walkImages(source, (image, path) => {
      if (image.url.startsWith('/')) {
        const file = assertSafeSourcePath(image.url, path);
        trackLocalReference(sourceUrls, image.url, file, path, true);
      } else {
        validateCloudinaryReference(image, path);
        sourceRemoteReferences.push({ url: image.url, publicId: image.publicId });
        remoteReferences.push({ url: image.url, publicId: image.publicId });
      }
    });

    const databaseDocuments = [];
    const databaseCounts = {};
    for (const name of CONTENT_COLLECTIONS) {
      const collection = db.collection(name);
      const documents = await collection.find({}).toArray();
      databaseCounts[name] = documents.length;
      for (const document of documents) {
        const localPaths = [];
        walkImages(document, (image, path) => {
          if (image.url.startsWith('/')) {
            const file = assertSafeSourcePath(image.url, `${name}.${path}`);
            trackLocalReference(sourceUrls, image.url, file, `${name}.${path}`, false);
            localPaths.push({ image, path, url: image.url });
          } else {
            validateCloudinaryReference(image, `${name}.${path}`);
            remoteReferences.push({ url: image.url, publicId: image.publicId });
          }
        });
        if (localPaths.length) databaseDocuments.push({ collection: name, document, localPaths });
      }
    }

    const assetCandidates = new Map();
    for (const [url, entry] of sourceUrls) {
      try {
        await access(entry.file);
      } catch {
        throw new Error(`Referenced local image is missing: ${url}`);
      }
      const data = await readFile(entry.file);
      assertImageFile(entry.file, data);
      let uploadFile = entry.file;
      let uploadData = data;
      if (apply && extname(entry.file).toLowerCase() === '.svg') {
        temporaryDirectory ||= await mkdtemp(join(tmpdir(), 'primecare-media-'));
        const rasterized = await rasterizeSvg(entry.file, temporaryDirectory);
        uploadFile = rasterized.file;
        uploadData = rasterized.data;
      }
      const digest = hash(data);
      const preferredFolder = Object.entries(entry.folderCounts)
        .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]?.[0];
      const candidate = {
        url,
        file: entry.file,
        data,
        uploadFile,
        uploadData,
        sha256: digest,
        md5: hash(uploadData, 'md5'),
        references: entry.sourceCount + entry.databaseCount,
        sourceCount: entry.sourceCount,
        databaseCount: entry.databaseCount,
        folder: preferredFolder || imageFolderForFile(entry.file),
        publicId: publicIdForFile(entry.file, preferredFolder),
        bytes: data.length,
      };
      const current = assetCandidates.get(digest);
      if (!current) {
        assetCandidates.set(digest, { canonical: candidate, aliases: [candidate] });
      } else {
        current.aliases.push(candidate);
        if (
          candidate.references > current.canonical.references ||
          (candidate.references === current.canonical.references && candidate.url < current.canonical.url)
        ) {
          current.canonical = candidate;
        }
      }
    }

    const cloudinaryInventory = await listCloudinaryAssets();
    const countsBefore = {};
    for (const name of CONTENT_COLLECTIONS) countsBefore[name] = databaseCounts[name];
    const sourceTotal = [...sourceUrls.values()].length;
    const uniqueFileCount = assetCandidates.size;
    const plan = {
      database: DATABASE_NAME,
      collections: countsBefore,
      localReferencedPaths: sourceTotal,
      uniqueImageFiles: uniqueFileCount,
      duplicateFiles: sourceTotal - uniqueFileCount,
      imagesByFolder: [...assetCandidates.values()].reduce((counts, group) => {
        counts[group.canonical.folder] = (counts[group.canonical.folder] || 0) + 1;
        return counts;
      }, {}),
      sourceRemoteReferences: sourceRemoteReferences.length,
      databaseDocumentsNeedingImageUpdates: databaseDocuments.length,
      cloudinaryAssetsBefore: cloudinaryInventory.length,
      apply,
    };

    if (!sourceUrls.size && !databaseDocuments.length) {
      const uniqueRemoteReferences = [...new Map(
        remoteReferences.map((reference) => [reference.publicId, reference]),
      ).values()];
      await runLimited(uniqueRemoteReferences, 6, async (reference) => {
        const asset = await getCloudinaryAsset(reference.publicId);
        if (!asset || asset.secure_url !== reference.url) {
          throw new Error(`Cloudinary record does not match the live content reference ${reference.publicId}.`);
        }
        await verifyDelivery(reference.url);
      });
      console.log(JSON.stringify({
        plan,
        alreadyMigrated: true,
        changesApplied: false,
        verifiedCloudinaryAssets: uniqueRemoteReferences.length,
      }, null, 2));
      return;
    }

    if (!apply) {
      console.log(JSON.stringify({ plan, changesApplied: false }, null, 2));
      return;
    }

    const verifiedAssets = new Map();
    const uploaded = [];
    const reused = [];
    const writeFailureManifest = async (stage, failures) => {
      await writeFile(manifestPath, `${JSON.stringify({
        generatedAt: new Date().toISOString(),
        status: 'failed',
        stage,
        database: DATABASE_NAME,
        plan,
        uploaded,
        reused,
        failures,
        atlasUpdated: false,
        localFilesRemoved: false,
      }, null, 2)}\n`, { mode: 0o644 });
    };
    for (const group of assetCandidates.values()) {
      const { canonical } = group;
      const basePublicId = canonical.publicId;
      let publicId = basePublicId;
      let existing = await getCloudinaryAsset(publicId);
      if (existing && !await cloudinaryAssetMatches(existing, canonical)) {
        publicId = `${basePublicId}-${canonical.sha256.slice(0, 10)}`;
        existing = await getCloudinaryAsset(publicId);
        if (existing && !await cloudinaryAssetMatches(existing, canonical)) {
          throw new Error(`Cloudinary public ID collision needs manual review: ${publicId}`);
        }
      }
      let result;
      if (existing) {
        result = existing;
        reused.push(publicId);
      } else {
        try {
          result = await cloudinary.uploader.upload(canonical.uploadFile, {
            public_id: publicId,
            resource_type: 'image',
            type: 'upload',
            overwrite: false,
            unique_filename: false,
            use_filename: false,
            allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          });
        } catch (error) {
          const message = error?.message || error?.error?.message || 'Unknown Cloudinary upload error.';
          const failure = { sourceFilename: basename(canonical.file), publicId, message };
          await writeFailureManifest('cloudinary-upload', [failure]);
          throw new Error(`Cloudinary upload failed for ${basename(canonical.file)}: ${message}`);
        }
        uploaded.push(publicId);
      }
      if (
        !result.secure_url ||
        !result.secure_url.startsWith('https://res.cloudinary.com/') ||
        !result.width ||
        !result.height
      ) {
        throw new Error(`Cloudinary returned incomplete image metadata for ${publicId}.`);
      }
      const asset = {
        url: result.secure_url,
        publicId,
        resourceType: 'image',
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
      };
      for (const alias of group.aliases) {
        verifiedAssets.set(alias.url, {
          ...asset,
          originalFilename: basename(alias.file),
          sha256: alias.sha256,
        });
      }
    }

    const deliveryUrls = [...new Set([...verifiedAssets.values()].map(({ url }) => url))];
    const deliveryFailures = [];
    await runLimited(deliveryUrls, 6, async (url) => {
      try {
        await verifyDelivery(url);
      } catch (error) {
        deliveryFailures.push({ url, message: error.message });
      }
    });
    if (deliveryFailures.length) {
      await writeFailureManifest('cloudinary-delivery-check', deliveryFailures);
      throw new Error(`Cloudinary delivery checks failed for ${deliveryFailures.length} image(s).`);
    }

    const updates = [];
    let updatedImageCount = 0;
    for (const { collection, document, localPaths } of databaseDocuments) {
      const set = {};
      for (const { image, path, url } of localPaths) {
        const asset = verifiedAssets.get(url);
        if (!asset) throw new Error(`No verified Cloudinary asset is available for ${url}.`);
        const mongoPath = path;
        set[`${mongoPath}.url`] = asset.url;
        set[`${mongoPath}.publicId`] = asset.publicId;
        set[`${mongoPath}.resourceType`] = asset.resourceType;
        set[`${mongoPath}.originalFilename`] = asset.originalFilename;
        set[`${mongoPath}.width`] = asset.width;
        set[`${mongoPath}.height`] = asset.height;
        set[`${mongoPath}.format`] = asset.format;
        set[`${mongoPath}.bytes`] = asset.bytes;
        if (!image.altText || typeof image.altText !== 'object') {
          set[`${mongoPath}.altText`] = { en: '', bn: '' };
        }
        updatedImageCount += 1;
      }
      updates.push({ collection, id: document._id, set });
    }

    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        for (const update of updates) {
          const result = await db.collection(update.collection).updateOne(
            { _id: update.id },
            { $set: update.set },
            { session },
          );
          if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
            throw new Error(`Atlas image update did not modify ${update.collection}/${update.id}.`);
          }
        }
      });
    } catch (error) {
      await writeFailureManifest('atlas-transaction', [{ message: error.message }]);
      throw error;
    } finally {
      await session.endSession();
    }

    walkImages(source, (image) => {
      if (!image.url.startsWith('/')) return;
      const asset = verifiedAssets.get(image.url);
      if (!asset) throw new Error(`No verified Cloudinary asset is available for source path ${image.url}.`);
      image.url = asset.url;
      image.publicId = asset.publicId;
      image.resourceType = asset.resourceType;
      image.originalFilename = asset.originalFilename;
      image.width = asset.width;
      image.height = asset.height;
      image.format = asset.format;
      image.bytes = asset.bytes;
      image.altText ??= { en: '', bn: '' };
    });
    const sourceTemp = `${sourcePath}.next`;
    await writeFile(sourceTemp, `${JSON.stringify(source, null, 2)}\n`, { mode: 0o644 });
    await rename(sourceTemp, sourcePath);

    const remainingLocalReferences = [];
    const countsAfter = {};
    for (const name of CONTENT_COLLECTIONS) {
      const documents = await db.collection(name).find({}).toArray();
      countsAfter[name] = documents.length;
      for (const document of documents) {
        walkImages(document, (image, path) => {
          if (image.url.startsWith('/')) remainingLocalReferences.push(`${name}.${path}`);
          else validateCloudinaryReference(image, `${name}.${path}`);
        });
      }
    }
    if (remainingLocalReferences.length) {
      throw new Error(`Atlas still has ${remainingLocalReferences.length} local image reference(s).`);
    }

    const finalManifest = {
      generatedAt: new Date().toISOString(),
      database: DATABASE_NAME,
      backup: {
        file: backup.file,
        sha256: backup.manifest.sha256,
        recordCount: backup.manifest.recordCount,
      },
      countsBefore,
      countsAfter,
      localReferencedPaths: sourceTotal,
      uniqueImageFiles: uniqueFileCount,
      duplicateFiles: sourceTotal - uniqueFileCount,
      imagesByFolder: plan.imagesByFolder,
      imageReferencesUpdated: updatedImageCount,
      databaseDocumentsUpdated: updates.length,
      cloudinaryAssetsBefore: cloudinaryInventory.map(({ public_id, secure_url, bytes, format, width, height }) => ({
        publicId: public_id,
        url: secure_url,
        bytes,
        format,
        width,
        height,
      })),
      uploaded,
      reused,
      failures: [],
      assets: [...verifiedAssets.values()].map((asset) => ({
        publicId: asset.publicId,
        secureUrl: asset.url,
        originalFilename: asset.originalFilename,
        sha256: asset.sha256,
        width: asset.width,
        height: asset.height,
        format: asset.format,
        bytes: asset.bytes,
      })),
      atlasLocalReferencesRemaining: remainingLocalReferences.length,
      localFilesRemoved: false,
    };
    await writeFile(manifestPath, `${JSON.stringify(finalManifest, null, 2)}\n`, { mode: 0o644 });
    console.log(JSON.stringify({
      ...plan,
      changesApplied: true,
      imageReferencesUpdated: updatedImageCount,
      databaseDocumentsUpdated: updates.length,
      uploaded: uploaded.length,
      reused: reused.length,
      atlasLocalReferencesRemaining: remainingLocalReferences.length,
      manifest: manifestPath,
      localFilesRemoved: false,
    }, null, 2));
  } finally {
    try {
      await client.close();
    } finally {
      if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true });
    }
  }
}

main().catch((error) => {
  console.error(`Content media migration failed: ${error?.message || error?.error?.message || 'Unknown error.'}`);
  process.exitCode = 1;
});
