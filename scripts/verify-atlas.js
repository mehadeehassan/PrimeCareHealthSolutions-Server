import '../Config/Env.js';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';
import { connectDatabase, disconnectDatabase, mongoose } from '../Config/Database.js';
import { validateTranslationUpdate } from '../Validation/TranslationValidation.js';

const sourcePath = resolve(dirname(fileURLToPath(import.meta.url)), '../data/primecare-site-content.json');
let target;

function ids(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

async function missingReferences(db, collection, field, targetCollection) {
  const documents = await db.collection(collection).find({ [field]: { $ne: null } }, { projection: { [field]: 1 } }).toArray();
  let missing = 0;
  for (const document of documents) {
    if (!await db.collection(targetCollection).findOne({ _id: document[field] }, { projection: { _id: 1 } })) missing += 1;
  }
  return missing;
}

try {
  target = assertAtlasMigrationEnvironment();
  const content = JSON.parse(await readFile(sourcePath, 'utf8'));
  const connection = await connectDatabase();
  if (connection.name !== 'primecare' || connection.name !== target.databaseName) {
    throw new Error('Connected database name does not match the explicitly requested primecare target.');
  }

  const db = mongoose.connection.db;
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  const counts = {};
  for (const { name } of collections) counts[name] = await db.collection(name).countDocuments();

  const expectedMinimums = {
    departments: content.departments.length,
    testcategories: content.testCategories.length,
    doctors: content.doctors.length,
    tests: content.tests.length,
    services: content.services.length,
    galleries: content.gallery.length,
    testimonials: content.testimonials.length,
    faqs: content.faqs.length,
    pages: content.cmsPages.length,
    roles: content.roles.length,
    homepages: 1,
    settings: 1,
    translations: 1,
  };
  const missingExpected = Object.fromEntries(Object.entries(expectedMinimums)
    .filter(([collection, expected]) => (counts[collection] ?? 0) < expected)
    .map(([collection, expected]) => [collection, { expected, actual: counts[collection] ?? 0 }]));

  const relationshipErrors = {
    doctorsWithoutDepartment: await missingReferences(db, 'doctors', 'department', 'departments'),
    testsWithoutCategory: await missingReferences(db, 'tests', 'category', 'testcategories'),
  };
  const homepage = await db.collection('homepages').findOne({ key: 'homepage' });
  const translationCatalog = await db.collection('translations').findOne(
    { key: 'messages' },
    { projection: { messages: 1 } },
  );
  const translationValidation = translationCatalog
    ? validateTranslationUpdate({ messages: translationCatalog.messages })
    : { error: 'Translation catalog is not initialized.' };
  const adminRole = await db.collection('roles').findOne(
    { name: 'admin' },
    { projection: { permissions: 1 } },
  );
  const adminTranslationPermissions = {
    view: Boolean(adminRole?.permissions?.includes('translations.view')),
    update: Boolean(adminRole?.permissions?.includes('translations.update')),
  };
  const translationHealth = {
    present: Boolean(translationCatalog),
    locales: Object.keys(translationCatalog?.messages ?? {}).sort(),
    keyShapeValid: !translationValidation.error,
    messageCount: translationValidation.messageCount ?? 0,
    adminRolePermissions: adminTranslationPermissions,
    error: translationValidation.error || null,
  };
  const checkIds = async (references, collection) => {
    const list = ids(references);
    return list.length - await db.collection(collection).countDocuments({ _id: { $in: list } });
  };
  for (const [field, collection] of [
    ['featuredDoctors', 'doctors'], ['featuredTests', 'tests'], ['services', 'services'],
    ['gallery', 'galleries'], ['testimonials', 'testimonials'], ['faqs', 'faqs'],
  ]) relationshipErrors[`homepage${field[0].toUpperCase()}${field.slice(1)}`] = await checkIds(homepage?.[field], collection);
  relationshipErrors.homepageDoctorSlides = await checkIds((homepage?.doctorHeroSlides ?? []).map((slide) => slide.doctor), 'doctors');
  relationshipErrors.packageTests = 0;
  for (const healthPackage of homepage?.healthPackages ?? []) {
    relationshipErrors.packageTests += await checkIds(healthPackage.tests, 'tests');
  }

  const packageCount = homepage?.healthPackages?.length ?? 0;
  const navigation = homepage?.navigation ?? [];
  const navigationErrors = {
    missingItems: Math.max(0, (content.homepage.navigation ?? []).length - navigation.length),
    duplicatePaths: navigation.length - new Set(navigation.map((item) => item.href)).size,
    invalidPaths: navigation.filter((item) => !item.href?.startsWith('/') || item.href.startsWith('//')).length,
  };
  const verification = {
    provider: 'MongoDB Atlas',
    host: target.host,
    database: connection.name,
    collections: Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([collection, records]) => ({ collection, records })),
    expectedMinimums,
    homepageHealthPackages: packageCount,
    homepageNavigationItems: navigation.length,
    expectedHomepageNavigationItems: (content.homepage.navigation ?? []).length,
    missingExpected,
    relationshipErrors,
    navigationErrors,
    translationHealth,
  };
  console.log(JSON.stringify(verification, null, 2));

  if (Object.keys(missingExpected).length || Object.values(relationshipErrors).some(Boolean) || Object.values(navigationErrors).some(Boolean) || packageCount < (content.homepage.healthPackages ?? []).length || translationHealth.error || !adminTranslationPermissions.view || !adminTranslationPermissions.update) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(target
    ? 'Atlas verification failed after target validation; database error details were suppressed.'
    : `Atlas verification refused safely: ${error?.message || 'target validation failed.'}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch(() => {});
}
