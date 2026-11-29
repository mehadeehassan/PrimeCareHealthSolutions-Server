// Read-only audit of diagnostic test classification.
//
// Verifies the Department -> Category -> Test structure without modifying any
// records. Anything that cannot be classified reliably is reported for Admin
// review instead of being assigned automatically.
//
// Usage:
//   node scripts/verify-diagnostic-classification.js [--report-only]
//
// Exit code is 1 when one or more items need Admin review (unless
// --report-only is passed), 0 otherwise.

import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../Config/Database.js';
import { Department } from '../Models/DepartmentModel.js';
import { TestCategory } from '../Models/TestCategoryModel.js';
import { Test } from '../Models/TestModel.js';

const reportOnly = process.argv.includes('--report-only');
const idOf = (value) => (value == null ? null : String(value));
const nameEn = (value) => value?.en || value?.bn || '';

try {
  await connectDatabase();

  const [departments, categories, tests] = await Promise.all([
    Department.find({}).lean(),
    TestCategory.find({}).lean(),
    Test.find({}).lean(),
  ]);

  const departmentById = new Map(departments.map((d) => [idOf(d._id), d]));
  const categoryById = new Map(categories.map((c) => [idOf(c._id), c]));

  const needsReview = [];
  const info = [];
  const invalidTestClassifications = new Set();

  // --- Departments -------------------------------------------------------
  for (const dept of departments) {
    if (!nameEn(dept.name)) needsReview.push(`Department ${idOf(dept._id)} has no name.`);
  }

  // --- Categories --------------------------------------------------------
  // Duplicate (case-insensitive English name) within the same department.
  const categoryNameKey = new Map();
  for (const cat of categories) {
    const deptId = idOf(cat.departmentId);
    if (!deptId) {
      needsReview.push(`Category "${nameEn(cat.name)}" (${idOf(cat._id)}) is not assigned to a department.`);
    } else if (!departmentById.has(deptId)) {
      needsReview.push(`Category "${nameEn(cat.name)}" (${idOf(cat._id)}) references a missing department ${deptId}.`);
    }
    if (!nameEn(cat.name)) needsReview.push(`Category ${idOf(cat._id)} has no name.`);
    const key = `${deptId || 'none'}::${nameEn(cat.name).trim().toLowerCase()}`;
    if (categoryNameKey.has(key)) {
      needsReview.push(`Duplicate category name "${nameEn(cat.name)}" in department ${deptId || 'none'} (${categoryNameKey.get(key)} and ${idOf(cat._id)}).`);
    } else {
      categoryNameKey.set(key, idOf(cat._id));
    }
  }

  // --- Tests -------------------------------------------------------------
  const testCodes = new Map();
  for (const test of tests) {
    const testId = idOf(test._id);
    const label = nameEn(test.name) || test.slug || testId;
    const deptId = idOf(test.departmentId);

    if (!deptId) {
      needsReview.push(`Test "${label}" (${testId}) has no department assigned.`);
      invalidTestClassifications.add(testId);
    } else if (!departmentById.has(deptId)) {
      needsReview.push(`Test "${label}" (${testId}) references a missing department ${deptId}.`);
      invalidTestClassifications.add(testId);
    }

    const assignedCategoryIds = [...new Set([test.category, ...(test.categoryIds || [])].filter(Boolean).map(idOf))];
    if (assignedCategoryIds.length === 0) {
      needsReview.push(`Test "${label}" (${testId}) has no category assigned.`);
      invalidTestClassifications.add(testId);
    }
    for (const catId of assignedCategoryIds) {
      const cat = categoryById.get(catId);
      if (!cat) {
        needsReview.push(`Test "${label}" (${testId}) references a missing category ${catId}.`);
        invalidTestClassifications.add(testId);
        continue;
      }
      const catDept = idOf(cat.departmentId);
      // Ambiguous: a test in department A using a category owned by department B.
      if (deptId && catDept && catDept !== deptId) {
        needsReview.push(`Test "${label}" (${testId}) is in department ${deptId} but category "${nameEn(cat.name)}" belongs to department ${catDept}.`);
        invalidTestClassifications.add(testId);
      }
    }

    const code = (test.code || test.testCode || '').trim().toUpperCase();
    if (code) {
      if (testCodes.has(code)) needsReview.push(`Duplicate test code "${code}" (${testCodes.get(code)} and ${testId}).`);
      else testCodes.set(code, testId);
    }

    // Informational only — never invented. Empty means "not configured".
    if (!test.image?.url) info.push(`Test "${label}" has no image.`);
    if (!test.priceConfigured || test.price == null) info.push(`Test "${label}" has no configured price.`);
    if (!(test.specimenType || test.sampleType)) info.push(`Test "${label}" has no sample/specimen recorded.`);
    if (!(test.reportingTime || test.reportDeliveryTime || test.reportDeliveryMinutes != null)) info.push(`Test "${label}" has no report time recorded.`);
  }

  // --- Department/Category usage ----------------------------------------
  const testsPerDept = new Map();
  const testsPerCategory = new Map();
  for (const test of tests) {
    const deptId = idOf(test.departmentId);
    if (deptId) testsPerDept.set(deptId, (testsPerDept.get(deptId) || 0) + 1);
    const categoryIds = (test.categoryIds && test.categoryIds.length ? test.categoryIds : [test.category]).filter(Boolean).map(idOf);
    for (const catId of categoryIds) testsPerCategory.set(catId, (testsPerCategory.get(catId) || 0) + 1);
  }
  for (const dept of departments) {
    const deptId = idOf(dept._id);
    const hasCategories = categories.some((c) => idOf(c.departmentId) === deptId);
    if (!hasCategories && !testsPerDept.has(deptId)) info.push(`Department "${nameEn(dept.name)}" has no categories or tests.`);
  }

  // --- Report ------------------------------------------------------------
  console.log('Diagnostic classification audit (read-only, no changes made)');
  console.log(`  departments: ${departments.length}`);
  console.log(`  categories:  ${categories.length}`);
  console.log(`  tests:       ${tests.length}`);
  console.log(`  tests in proper Department + Category: ${tests.length - invalidTestClassifications.size}/${tests.length}`);

  if (needsReview.length) {
    console.log(`\nNEEDS ADMIN REVIEW (${needsReview.length}):`);
    for (const line of needsReview) console.log(`  - ${line}`);
  } else {
    console.log('\nNEEDS ADMIN REVIEW: none.');
  }

  if (info.length) {
    console.log(`\nINFO (${info.length}, not blocking):`);
    for (const line of info.slice(0, 50)) console.log(`  - ${line}`);
    if (info.length > 50) console.log(`  ... and ${info.length - 50} more.`);
  }

  process.exitCode = needsReview.length && !reportOnly ? 1 : 0;
} catch (error) {
  console.error('Classification audit failed:', error?.message || error);
  process.exitCode = 2;
} finally {
  await disconnectDatabase();
}
