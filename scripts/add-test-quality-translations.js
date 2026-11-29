import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';
import { env } from '../Config/Env.js';
import { mongoose } from '../Config/Database.js';
import { Translation } from '../Models/TranslationModel.js';
import { validateTranslationUpdate } from '../Validation/TranslationValidation.js';

const apply = process.argv.includes('--apply');
const backupArg = process.argv.find((arg) => arg.startsWith('--backup-manifest='));
const backupManifestPath = backupArg
  ? resolve(backupArg.slice('--backup-manifest='.length))
  : '';

const additions = {
  en: {
    admin: {
      testQuality: {
        overviewTitle: 'Diagnostic test data quality',
        metrics: {
          total: 'Total tests',
          complete: 'Complete',
          incomplete: 'Incomplete',
          needsReview: 'Requires review',
          invalidRelationships: 'Invalid department/category links',
          missingPrice: 'Missing price',
          missingSampleType: 'Missing sample type',
          missingSampleRequirements: 'Missing sample requirements',
          missingReportReadyTime: 'Missing report-ready time',
          missingImage: 'Missing image',
        },
        completenessLabel: 'Completeness',
        reviewLabel: 'Review status',
        missingFieldsLabel: 'Data quality issues',
        completeness: { complete: 'Complete', incomplete: 'Incomplete' },
        reviewStatus: {
          needs_review: 'Needs review',
          not_reviewed: 'Not reviewed',
          reviewed: 'Reviewed',
        },
        filters: {
          allCompleteness: 'All completeness statuses',
          allReviewStatuses: 'All review statuses',
          allAvailability: 'All availability',
        },
        fields: {
          price: 'Price',
          sampleType: 'Sample type',
          sampleRequirements: 'Sample requirements',
          reportReadyTime: 'Report-ready time',
          image: 'Image',
        },
        missingFieldsShort: 'Missing: {fields}',
        noMissingFields: 'No required fields are missing.',
        reviewRequired: 'This test is awaiting an Admin review.',
        relationshipWarning: 'Review and correct the department/category relationship before marking this test reviewed.',
        relationshipIssues: {
          department_missing: 'No department is assigned.',
          department_unverified: 'The assigned department could not be verified.',
          category_missing: 'No category is assigned.',
          category_reference_missing: 'One or more category records no longer exist.',
          category_unverified: 'A category could not be verified.',
          category_department_missing: 'A category has no department assigned.',
          category_department_unverified: "A category's department could not be verified.",
          category_department_mismatch: 'The category belongs to a different department.',
        },
        markReviewed: 'Mark reviewed',
        fixRelationshipsFirst: 'Correct department/category assignments first',
        reviewSuccess: 'Test marked as reviewed.',
        exemptionsLabel: 'Not-applicable exceptions',
        exemptionsDescription: 'Only use an exception after verifying that the field does not apply; provide a reason.',
        sampleRequirementsNotApplicable: 'Sample requirements do not apply',
        imageNotApplicable: 'An image does not apply',
        exemptionReason: 'Reason for not applicable',
        exemptionReasonRequired: 'Provide a reason of at least five characters for each not-applicable field.',
      },
    },
    tests: { sampleRequirementsLabel: 'Sample requirements' },
  },
  bn: {
    admin: {
      testQuality: {
        overviewTitle: 'ডায়াগনস্টিক টেস্টের তথ্যের মান',
        metrics: {
          total: 'মোট টেস্ট',
          complete: 'সম্পূর্ণ',
          incomplete: 'অসম্পূর্ণ',
          needsReview: 'পর্যালোচনা প্রয়োজন',
          invalidRelationships: 'বিভাগ/ক্যাটাগরির সম্পর্ক সঠিক নয়',
          missingPrice: 'মূল্য নেই',
          missingSampleType: 'নমুনার ধরন নেই',
          missingSampleRequirements: 'নমুনার শর্তাবলি নেই',
          missingReportReadyTime: 'রিপোর্ট প্রস্তুতের সময় নেই',
          missingImage: 'ছবি নেই',
        },
        completenessLabel: 'তথ্যের সম্পূর্ণতা',
        reviewLabel: 'পর্যালোচনার অবস্থা',
        missingFieldsLabel: 'তথ্যের মান-সংক্রান্ত সমস্যা',
        completeness: { complete: 'সম্পূর্ণ', incomplete: 'অসম্পূর্ণ' },
        reviewStatus: {
          needs_review: 'পর্যালোচনা প্রয়োজন',
          not_reviewed: 'পর্যালোচনা করা হয়নি',
          reviewed: 'পর্যালোচিত',
        },
        filters: {
          allCompleteness: 'সব সম্পূর্ণতার অবস্থা',
          allReviewStatuses: 'সব পর্যালোচনার অবস্থা',
          allAvailability: 'সব প্রাপ্যতার অবস্থা',
        },
        fields: {
          price: 'মূল্য',
          sampleType: 'নমুনার ধরন',
          sampleRequirements: 'নমুনার শর্তাবলি',
          reportReadyTime: 'রিপোর্ট প্রস্তুতের সময়',
          image: 'ছবি',
        },
        missingFieldsShort: 'অনুপস্থিত: {fields}',
        noMissingFields: 'কোনো আবশ্যক তথ্য অনুপস্থিত নেই।',
        reviewRequired: 'এই টেস্টটি অ্যাডমিন পর্যালোচনার অপেক্ষায় রয়েছে।',
        relationshipWarning: 'পর্যালোচিত হিসেবে চিহ্নিত করার আগে বিভাগ/ক্যাটাগরির সম্পর্ক যাচাই ও সংশোধন করুন।',
        relationshipIssues: {
          department_missing: 'কোনো বিভাগ নির্ধারিত নেই।',
          department_unverified: 'নির্ধারিত বিভাগ যাচাই করা যায়নি।',
          category_missing: 'কোনো ক্যাটাগরি নির্ধারিত নেই।',
          category_reference_missing: 'এক বা একাধিক ক্যাটাগরির রেকর্ড আর বিদ্যমান নেই।',
          category_unverified: 'একটি ক্যাটাগরি যাচাই করা যায়নি।',
          category_department_missing: 'একটি ক্যাটাগরির কোনো বিভাগ নির্ধারিত নেই।',
          category_department_unverified: 'একটি ক্যাটাগরির বিভাগ যাচাই করা যায়নি।',
          category_department_mismatch: 'ক্যাটাগরিটি ভিন্ন বিভাগের অন্তর্ভুক্ত।',
        },
        markReviewed: 'পর্যালোচিত হিসেবে চিহ্নিত করুন',
        fixRelationshipsFirst: 'আগে বিভাগ/ক্যাটাগরির নির্ধারণ সংশোধন করুন',
        reviewSuccess: 'টেস্টটি পর্যালোচিত হিসেবে চিহ্নিত হয়েছে।',
        exemptionsLabel: 'প্রযোজ্য নয় এমন ক্ষেত্র',
        exemptionsDescription: 'যাচাই করে নিশ্চিত হলেই ক্ষেত্রটি প্রযোজ্য নয় হিসেবে চিহ্নিত করুন এবং কারণ লিখুন।',
        sampleRequirementsNotApplicable: 'নমুনার শর্তাবলি প্রযোজ্য নয়',
        imageNotApplicable: 'ছবি প্রযোজ্য নয়',
        exemptionReason: 'প্রযোজ্য নয় হওয়ার কারণ',
        exemptionReasonRequired: 'প্রযোজ্য নয় এমন প্রতিটি ক্ষেত্রের জন্য কমপক্ষে পাঁচ অক্ষরের কারণ লিখুন।',
      },
    },
    tests: { sampleRequirementsLabel: 'নমুনার শর্তাবলি' },
  },
};

function getPath(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function setPath(object, path, value) {
  const keys = path.split('.');
  let cursor = object;
  for (const key of keys.slice(0, -1)) {
    if (!cursor[key] || typeof cursor[key] !== 'object' || Array.isArray(cursor[key])) {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  cursor[keys.at(-1)] = value;
}

function flatten(value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return child && typeof child === 'object' && !Array.isArray(child)
      ? flatten(child, path)
      : [[path, child]];
  });
}

function mergeMissingMessages(messages) {
  const merged = structuredClone(messages);
  let missingCount = 0;
  for (const locale of ['en', 'bn']) {
    for (const [path, value] of flatten(additions[locale])) {
      const current = getPath(merged[locale], path);
      if (current === undefined) {
        setPath(merged[locale], path, value);
        missingCount += 1;
      } else if (typeof current !== 'string') {
        throw new Error(`Existing translation key ${locale}.${path} is not text; no changes were made.`);
      }
    }
  }
  return { merged, missingCount };
}

async function hashFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function validateBackup(target) {
  if (!backupManifestPath) {
    throw new Error('Production writes require --backup-manifest=<private-backup-manifest.json>.');
  }
  const manifest = JSON.parse(await readFile(backupManifestPath, 'utf8'));
  if (
    manifest.database !== 'primecare' ||
    !Array.isArray(manifest.hosts) ||
    !manifest.hosts.some((host) => target.hosts.includes(host))
  ) {
    throw new Error('The backup manifest does not identify the primecare Atlas database.');
  }
  const manifestDirectory = dirname(backupManifestPath);
  const backupPath = isAbsolute(manifest.file)
    ? resolve(manifest.file)
    : resolve(manifestDirectory, manifest.file);
  const pathWithinManifestDirectory = relative(manifestDirectory, backupPath);
  if (
    !manifest.file ||
    pathWithinManifestDirectory.startsWith(`..${sep}`) ||
    pathWithinManifestDirectory === '..' ||
    isAbsolute(pathWithinManifestDirectory)
  ) {
    throw new Error('The backup manifest points outside its private directory.');
  }
  const fileInfo = await stat(backupPath);
  if ((fileInfo.mode & 0o077) !== 0) {
    throw new Error('The Atlas backup must remain private (permissions 0600 or stricter).');
  }
  if (await hashFile(backupPath) !== manifest.sha256) {
    throw new Error('The Atlas backup checksum does not match its manifest.');
  }
  const count = Object.values(manifest.collections || {}).reduce((sum, value) => sum + value, 0);
  if (count !== manifest.recordCount) {
    throw new Error('The Atlas backup collection counts do not match its manifest.');
  }
}

let connected = false;
try {
  const target = assertAtlasMigrationEnvironment();
  if (apply) await validateBackup(target);

  await mongoose.connect(env.mongodbUrl, {
    dbName: target.databaseName,
    autoCreate: false,
    autoIndex: false,
    maxPoolSize: 1,
    connectTimeoutMS: 10000,
    serverSelectionTimeoutMS: 10000,
  });
  connected = true;
  if (mongoose.connection.name !== 'primecare') {
    throw new Error('Connected database name does not match the explicitly requested primecare target.');
  }

  const existing = await Translation.findOne({ key: 'messages' })
    .select('messages updatedAt')
    .lean();
  if (!existing || !existing.messages || !existing.updatedAt) {
    throw new Error('The existing Atlas translation catalog is missing required data; no changes were made.');
  }
  const currentValidation = validateTranslationUpdate({ messages: existing.messages });
  if (currentValidation.error) {
    throw new Error('The existing translation catalog is invalid; it was preserved for manual review.');
  }

  const { merged, missingCount } = mergeMissingMessages(existing.messages);
  const nextValidation = validateTranslationUpdate({ messages: merged });
  if (nextValidation.error) {
    throw new Error('The additive translation update failed bilingual catalog validation.');
  }

  if (!apply) {
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'dry-run',
      missingLocaleEntries: missingCount,
      messageCount: nextValidation.messageCount,
      existingCatalogPreserved: true,
    }, null, 2));
  } else if (missingCount === 0) {
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'already-current',
      messageCount: nextValidation.messageCount,
      existingCatalogPreserved: true,
    }, null, 2));
  } else {
    const result = await Translation.updateOne(
      { _id: existing._id, updatedAt: existing.updatedAt },
      { $set: { messages: merged, updatedBy: 'test-quality-translations' } },
      { runValidators: true },
    );
    if (result.modifiedCount !== 1) {
      throw new Error('The translation catalog changed during this update; no overwrite was attempted.');
    }

    const verified = await Translation.findOne({ key: 'messages' })
      .select('messages updatedAt')
      .lean();
    const verification = validateTranslationUpdate({ messages: verified?.messages });
    const remainingMissing = verified
      ? mergeMissingMessages(verified.messages).missingCount
      : Number.POSITIVE_INFINITY;
    if (
      !verified ||
      verification.error ||
      verification.messageCount !== nextValidation.messageCount ||
      remainingMissing > 0
    ) {
      throw new Error('The additive translation update failed post-write verification.');
    }
    console.log(JSON.stringify({
      database: mongoose.connection.name,
      mode: 'applied',
      addedLocaleEntries: missingCount,
      messageCount: verification.messageCount,
      bilingualCatalogVerified: true,
    }, null, 2));
  }
} catch (error) {
  console.error(`Test-quality translation migration refused safely: ${error?.message || 'validation failed.'}`);
  process.exitCode = 1;
} finally {
  if (connected) await mongoose.disconnect();
}
