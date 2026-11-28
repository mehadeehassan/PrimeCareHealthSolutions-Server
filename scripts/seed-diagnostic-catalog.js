import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../Config/Database.js';
import { assertAtlasMigrationEnvironment } from './demo-safety.js';

const source = resolve(dirname(fileURLToPath(import.meta.url)), '../data/primecare-diagnostic-catalog.json');
const counts = Object.fromEntries(['departments', 'testCategories', 'tests'].map((key) => [key, { created: 0, updated: 0, reused: 0, skipped: 0 }]));
const count = (collection, action) => { counts[collection][action] += 1; };

try {
  const target = assertAtlasMigrationEnvironment();
  const catalog = JSON.parse(await readFile(source, 'utf8'));
  const connection = await connectDatabase();
  if (connection.name !== 'primecare' || connection.name !== target.databaseName) throw new Error('Connected database name does not match the requested primecare database.');
  const [{ Department }, { TestCategory }, { Test }] = await Promise.all([
    import('../Models/DepartmentModel.js'), import('../Models/TestCategoryModel.js'), import('../Models/TestModel.js'),
  ]);
  const departmentIds = new Map();
  const categoryIds = new Map();
  const testsToMap = new Map();

  for (const departmentData of catalog.departments) {
    let department = await Department.findOne({ slug: departmentData.slug });
    if (!department) {
      department = await Department.create({ slug: departmentData.slug, code: departmentData.code, name: departmentData.name, status: 'active', displayOrder: 100 + departmentIds.size });
      count('departments', 'created');
    } else {
      let changed = false;
      if (!department.code && departmentData.code) { department.code = departmentData.code; changed = true; }
      if ((!department.name?.bn || !department.name?.en) && departmentData.name) { department.name = { en: department.name?.en || departmentData.name.en, bn: department.name?.bn || departmentData.name.bn }; changed = true; }
      if (changed) { await department.save(); count('departments', 'updated'); } else count('departments', 'reused');
    }
    departmentIds.set(departmentData.slug, department._id);

    for (const [categoryIndex, categoryData] of departmentData.categories.entries()) {
      let category = await TestCategory.findOne({ slug: categoryData.slug });
      if (!category) {
        category = await TestCategory.create({ slug: categoryData.slug, code: `${departmentData.code}-${categoryIndex + 1}`, name: categoryData.name, departmentId: department._id, status: 'active', displayOrder: categoryIndex + 1 });
        count('testCategories', 'created');
      } else {
        let changed = false;
        if (!category.departmentId) { category.departmentId = department._id; changed = true; }
        if (!category.code) { category.code = `${departmentData.code}-${categoryIndex + 1}`; changed = true; }
        if ((!category.name?.bn || !category.name?.en) && categoryData.name) { category.name = { en: category.name?.en || categoryData.name.en, bn: category.name?.bn || categoryData.name.bn }; changed = true; }
        if (changed) { await category.save(); count('testCategories', 'updated'); } else count('testCategories', 'reused');
      }
      categoryIds.set(categoryData.slug, category._id);
      for (const [slug, nameEn, nameBn] of categoryData.tests) {
        const item = testsToMap.get(slug) || { slug, name: { en: nameEn, bn: nameBn }, departmentId: department._id, categoryIds: [] };
        if (!item.categoryIds.some((id) => String(id) === String(category._id))) item.categoryIds.push(category._id);
        testsToMap.set(slug, item);
      }
    }
  }

  const legacyCategoryDepartment = {
    pathology: 'clinical-pathology', imaging: 'radiology-imaging', 'cardiac-tests': 'radiology-imaging',
    hormone: 'hormone-endocrinology', microbiology: 'microbiology', 'womens-health': 'hormone-endocrinology',
    preventive: 'clinical-biochemistry', 'neurology-tests': 'radiology-imaging',
  };
  for (const [slug, departmentSlug] of Object.entries(legacyCategoryDepartment)) {
    const category = await TestCategory.findOne({ slug });
    if (!category || category.departmentId || !departmentIds.has(departmentSlug)) continue;
    category.departmentId = departmentIds.get(departmentSlug);
    await category.save();
    count('testCategories', 'updated');
  }

  for (const item of testsToMap.values()) {
    const escaped = item.name.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let test = await Test.findOne({ $or: [{ slug: item.slug }, { 'name.en': { $regex: `^${escaped}$`, $options: 'i' } }] });
    if (!test) {
      test = await Test.create({
        slug: item.slug,
        code: undefined,
        name: item.name,
        departmentId: item.departmentId,
        categoryIds: item.categoryIds,
        category: item.categoryIds[0] || null,
        price: null,
        priceConfigured: false,
        discountPrice: null,
        preparation: { en: '', bn: '' },
        preparationInstructions: '',
        preparationInstructionsBn: '',
        sampleType: '',
        specimenType: '',
        reportingTime: '',
        reportDeliveryMinutes: null,
        reportTimeConfigured: false,
        fastingRequired: false,
        fastingHours: 0,
        availability: true,
        popular: false,
        featured: false,
        status: 'published',
      });
      count('tests', 'created');
      continue;
    }
    let changed = false;
    const categorySet = new Set([...(test.categoryIds || []).map(String), ...item.categoryIds.map(String)]);
    if (categorySet.size !== (test.categoryIds || []).length) { test.categoryIds = [...categorySet]; changed = true; }
    if (!test.category && item.categoryIds[0]) { test.category = item.categoryIds[0]; changed = true; }
    if (!test.departmentId) { test.departmentId = item.departmentId; changed = true; }
    if (!test.testCode && test.code) { test.testCode = test.code; changed = true; }
    if (!test.reportDeliveryTime && test.reportingTime) { test.reportDeliveryTime = test.reportingTime; changed = true; }
    if (test.fastingDuration == null && test.fastingHours) { test.fastingDuration = test.fastingHours; changed = true; }
    const priceConfigured = test.price !== null && test.price !== undefined;
    if (test.priceConfigured !== priceConfigured) { test.priceConfigured = priceConfigured; changed = true; }
    const reportTimeConfigured = test.reportDeliveryMinutes !== null && test.reportDeliveryMinutes !== undefined;
    if (test.reportTimeConfigured !== reportTimeConfigured) { test.reportTimeConfigured = reportTimeConfigured; changed = true; }
    // Reuse an existing admin record without changing its name, price, instructions, or publication state.
    if (changed) { await test.save(); count('tests', 'updated'); } else count('tests', 'reused');
  }

  // Remove only the duplicate, unpriced catalog row created by the first run
  // of this migration; any edited or priced record is preserved for review.
  const duplicateBilirubin = await Test.findOne({
    slug: 'bilirubin-total', 'name.en': 'Bilirubin, Total', price: null, code: { $in: [null, ''] }, updatedBy: '',
  });
  let duplicateCleanup = { removed: 0, preserved: 0 };
  if (duplicateBilirubin) {
    await Test.deleteOne({ _id: duplicateBilirubin._id });
    duplicateCleanup.removed = 1;
  } else if (await Test.exists({ slug: 'bilirubin-total' })) duplicateCleanup.preserved = 1;

  const db = mongoose.connection.db;
  const summary = {
    provider: 'MongoDB Atlas',
    database: connection.name,
    collectionCounts: {
      departments: await db.collection('departments').countDocuments(),
      testcategories: await db.collection('testcategories').countDocuments(),
      tests: await db.collection('tests').countDocuments(),
    },
    processed: counts,
    uniqueCatalogTests: testsToMap.size,
    duplicateTestNamesMappedToMultipleCategories: [...testsToMap.values()].filter((item) => item.categoryIds.length > 1).length,
    duplicateCleanup,
  };
  console.log(JSON.stringify(summary, null, 2));
} catch (error) {
  console.error(`Diagnostic catalog migration failed safely: ${error?.message || 'unknown error'}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch(() => {});
}
