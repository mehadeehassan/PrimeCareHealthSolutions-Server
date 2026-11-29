import test from 'node:test';
import assert from 'node:assert/strict';
import { getTestDataQuality, summarizeTestDataQuality } from '../Service/TestDataQualityService.js';

const department = {
  _id: 'dept-1',
  name: { en: 'Hematology', bn: 'হেমাটোলজি' },
};

const category = {
  _id: 'category-1',
  name: { en: 'Blood Tests', bn: 'রক্ত পরীক্ষা' },
  departmentId: department,
};

function completeTest(overrides = {}) {
  return {
    name: { en: 'CBC', bn: 'সিবিসি' },
    departmentId: department,
    categoryIds: [category],
    price: 500,
    priceConfigured: true,
    sampleType: 'Blood',
    sampleRequirements: 'Fasting required',
    reportDeliveryMinutes: 1440,
    image: { url: 'https://res.cloudinary.com/primecare/image/upload/cbc.png' },
    ...overrides,
  };
}

test('complete test data requires all audited fields and valid relationships', () => {
  const quality = getTestDataQuality(completeTest());

  assert.equal(quality.completeness, 'complete');
  assert.deepEqual(quality.missingFields, []);
  assert.deepEqual(quality.relationshipIssues, []);
});

test('explicit, reasoned exemptions distinguish not-applicable fields from missing data', () => {
  const quality = getTestDataQuality(
    completeTest({
      sampleRequirements: '',
      image: { url: '' },
      dataQualityExemptions: [
        { field: 'sampleRequirements', reason: 'No special requirements apply.' },
        { field: 'image', reason: 'No illustrative image is maintained.' },
      ],
    }),
  );

  assert.equal(quality.completeness, 'complete');
  assert.deepEqual(quality.missingFields, []);
  assert.deepEqual(
    quality.notApplicable.map((entry) => entry.field),
    ['sampleRequirements', 'image'],
  );
});

test('critical missing values and department/category mismatches remain incomplete and flagged', () => {
  const otherDepartment = {
    _id: 'dept-2',
    name: { en: 'Microbiology', bn: 'মাইক্রোবায়োলজি' },
  };
  const incompleteTest = completeTest({
    price: null,
    priceConfigured: false,
    sampleType: '',
    specimenType: '',
    reportDeliveryMinutes: null,
    categoryIds: [{ ...category, departmentId: otherDepartment }],
  });
  const quality = getTestDataQuality(incompleteTest);

  assert.equal(quality.completeness, 'incomplete');
  assert.equal(quality.reviewStatus, 'needs_review');
  assert.deepEqual(quality.missingFields, ['price', 'sampleType', 'reportReadyTime']);
  assert.equal(quality.relationshipIssues.length, 1);
  const summary = summarizeTestDataQuality([completeTest(), incompleteTest]);
  assert.equal(summary.total, 2);
  assert.equal(summary.complete, 1);
  assert.equal(summary.incomplete, 1);
  assert.equal(summary.invalidRelationships, 1);
  assert.equal(summary.missingPrice, 1);
  assert.equal(summary.notReviewed, 1);
  assert.equal(summary.reviewed, 0);
});

test('an exemption without a reason does not make a field complete', () => {
  const quality = getTestDataQuality(
    completeTest({
      sampleRequirements: '',
      dataQualityExemptions: [{ field: 'sampleRequirements', reason: '' }],
    }),
  );

  assert.equal(quality.completeness, 'incomplete');
  assert.deepEqual(quality.missingFields, ['sampleRequirements']);
  assert.deepEqual(quality.notApplicable, []);
});

test('quality summary separates reviewed, not-reviewed and needs-review tests', () => {
  const summary = summarizeTestDataQuality([
    completeTest({ reviewStatus: 'reviewed' }),
    completeTest(),
    completeTest({ reviewStatus: 'needs_review', reviewReason: 'Check the record.' }),
  ]);

  assert.equal(summary.total, 3);
  assert.equal(summary.reviewed, 1);
  assert.equal(summary.notReviewed, 1);
  assert.equal(summary.needsReview, 1);
});
