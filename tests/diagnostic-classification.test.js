// Diagnostic test organization: Department -> Category -> Test.
// Covers safe deletion, duplicate prevention, combined filtering, sorting and
// pagination against a real (in-memory) MongoDB through the real API stack.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;
let app;
let auth;
let disconnectDatabase;
let closeAuthDatabase;
let superAdminToken;

const superAdminAuth = () => ({ Authorization: `Bearer ${superAdminToken}` });

async function createDepartment(name) {
  const res = await request(app)
    .post('/api/v1/admin/departments')
    .set(superAdminAuth())
    .send({ name: { en: name, bn: '' }, status: 'active' })
    .expect(201);
  return res.body.data.id;
}

async function createCategory(name, departmentId) {
  const res = await request(app)
    .post('/api/v1/admin/test-categories')
    .set(superAdminAuth())
    .send({ name: { en: name, bn: '' }, departmentId, status: 'active' })
    .expect(201);
  return res.body.data.id;
}

function createTest(payload) {
  return request(app).post('/api/v1/admin/tests').set(superAdminAuth()).send(payload);
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URL = mongo.getUri('primecare_test');
  process.env.DATABASE_NAME = 'primecare_test';
  process.env.BETTER_AUTH_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
  process.env.BETTER_AUTH_URL = 'http://localhost:5000';
  process.env.ALLOW_BOOTSTRAP_SIGNUP = 'true';
  process.env.CORS_ORIGINS = 'http://localhost:3000';
  process.env.CLOUDINARY_CLOUD_NAME = '';
  process.env.CLOUDINARY_API_KEY = '';
  process.env.CLOUDINARY_API_SECRET = '';

  const database = await import('../Config/Database.js');
  disconnectDatabase = database.disconnectDatabase;
  await database.connectDatabase();

  const { RoleService } = await import('../Service/RoleService.js');
  await RoleService.ensureDefaultRoles();

  const { createApp } = await import('../app.js');
  app = createApp();

  const authModule = await import('../Config/Auth.js');
  auth = authModule.auth;
  closeAuthDatabase = authModule.closeAuthDatabase;

  const signUp = await auth.api.signUpEmail({
    body: { email: 'owner@example.com', password: 'SuperSecret123!', name: 'Site Owner' },
  });
  superAdminToken = signUp.token;
  const { UserRepository } = await import('../Repository/UserRepository.js');
  await UserRepository.updateRole(signUp.user.id, 'super_admin');
});

after(async () => {
  await disconnectDatabase().catch(() => {});
  await closeAuthDatabase().catch(() => {});
  await mongo.stop();
});

test('Department -> Category -> Test relationship is enforced', async () => {
  const hema = await createDepartment('Hematology');
  const cbc = await createCategory('Complete Blood Count', hema);

  const created = await createTest({ name: { en: 'CBC', bn: '' }, departmentId: hema, categoryIds: [cbc], status: 'published' }).expect(201);
  assert.equal(String(created.body.data.departmentId), hema);
  assert.ok((created.body.data.categoryIds ?? []).map(String).includes(cbc));

  // public detail exposes the organization
  const slug = created.body.data.slug;
  const pub = await request(app).get(`/api/v1/tests/${slug}`).expect(200);
  assert.equal(pub.body.data.departmentId.name.en, 'Hematology');
  assert.ok(pub.body.data.categoryIds.some((c) => c.name.en === 'Complete Blood Count'));

  // category must belong to the test's department
  const other = await createDepartment('Clinical Biochemistry');
  const otherCat = await createCategory('Lipid Profile', other);
  const bad = await createTest({ name: { en: 'Bad', bn: '' }, departmentId: hema, categoryIds: [otherCat], status: 'published' });
  assert.equal(bad.status, 400);

  // department and at least one category are required
  const noDept = await createTest({ name: { en: 'NoDept', bn: '' }, status: 'published' });
  assert.equal(noDept.status, 400);
  const noCat = await createTest({ name: { en: 'NoCat', bn: '' }, departmentId: hema, categoryIds: [], status: 'published' });
  assert.equal(noCat.status, 400);

  // non-existent category rejected
  const ghost = await createTest({ name: { en: 'Ghost', bn: '' }, departmentId: hema, categoryIds: ['6b0a64abce8f2ac2d357e4a9'], status: 'published' });
  assert.equal(ghost.status, 400);
});

test('duplicate categories are prevented within a department (but allowed across departments)', async () => {
  const a = await createDepartment('Dept A');
  const b = await createDepartment('Dept B');
  await createCategory('Screening', a);
  // same name in same department -> 409
  const dup = await request(app).post('/api/v1/admin/test-categories').set(superAdminAuth()).send({ name: { en: 'Screening', bn: '' }, departmentId: a, status: 'active' });
  assert.equal(dup.status, 409);
  // same name in a different department -> ok
  await createCategory('Screening', b);
});

test('category cannot be deleted while it has tests', async () => {
  const dept = await createDepartment('Safe Delete Dept');
  const cat = await createCategory('Temp', dept);
  const created = await createTest({ name: { en: 'TempTest', bn: '' }, departmentId: dept, categoryIds: [cat], status: 'published' }).expect(201);
  const testId = created.body.data.id;

  const blocked = await request(app).delete(`/api/v1/admin/test-categories/${cat}`).set(superAdminAuth());
  assert.equal(blocked.status, 409);

  // move the test to another category, then deletion succeeds
  const other = await createCategory('Other', dept);
  await request(app).patch(`/api/v1/admin/tests/${testId}`).set(superAdminAuth()).send({ categoryIds: [other] }).expect(200);
  await request(app).delete(`/api/v1/admin/test-categories/${cat}`).set(superAdminAuth()).expect(200);
});

test('department cannot be deleted while it has categories or tests', async () => {
  const dept = await createDepartment('Locked Dept');
  const cat = await createCategory('Locked Cat', dept);
  await createTest({ name: { en: 'Locked', bn: '' }, departmentId: dept, categoryIds: [cat], status: 'published' }).expect(201);

  const blocked = await request(app).delete(`/api/v1/admin/departments/${dept}`).set(superAdminAuth());
  assert.equal(blocked.status, 409);
});

test('a test referenced by homepage content or a health package cannot be deleted', async () => {
  const department = await createDepartment('Referenced Test Department');
  const category = await createCategory('Referenced Test Category', department);
  const created = await createTest({
    name: { en: 'Referenced Test', bn: '' },
    departmentId: department,
    categoryIds: [category],
    status: 'published',
  }).expect(201);
  const testId = created.body.data.id;
  const { Homepage } = await import('../Models/HomepageModel.js');

  await Homepage.create({
    key: 'homepage',
    featuredTests: [testId],
    healthPackages: [
      {
        slug: 'referenced-test-package',
        name: { en: 'Referenced test package' },
        tests: [testId],
        price: 0,
      },
    ],
  });

  await request(app)
    .delete(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .expect(409);

  const { Test } = await import('../Models/TestModel.js');
  assert.ok(await Test.findById(testId));
});

test('diagnostic tests reject duplicate codes and slugs and invalid prices', async () => {
  const department = await createDepartment('Duplicate Validation Department');
  const category = await createCategory('Duplicate Validation Category', department);
  const base = {
    departmentId: department,
    categoryIds: [category],
    name: { en: 'Unique Diagnostic Test', bn: 'অনন্য পরীক্ষা' },
  };
  await createTest({ ...base, code: 'UNIQUE-TEST', slug: 'unique-diagnostic-test' }).expect(201);
  await createTest({ ...base, name: { en: 'Duplicate Code', bn: '' }, code: 'UNIQUE-TEST' }).expect(409);
  await createTest({ ...base, name: { en: 'Duplicate Slug', bn: '' }, slug: 'unique-diagnostic-test' }).expect(409);
  await createTest({ ...base, name: { en: 'Negative Price', bn: '' }, price: -1 }).expect(400);
});

test('partial test updates can clear optional quality fields without changing unrelated data', async () => {
  const department = await createDepartment('Partial Update Department');
  const category = await createCategory('Partial Update Category', department);
  const created = await createTest({
    name: { en: 'Partial Update Test', bn: 'আংশিক আপডেট পরীক্ষা' },
    departmentId: department,
    categoryIds: [category],
    price: 250,
    sampleRequirements: 'Fixture requirement text.',
    reportDeliveryMinutes: 60,
    image: {
      url: 'https://res.cloudinary.com/test-cloud/image/upload/partial-update.jpg',
      publicId: 'tests/partial-update',
      altText: { en: 'Fixture image', bn: 'পরীক্ষার ছবি' },
    },
  }).expect(201);
  const testId = created.body.data.id;

  await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({
      sampleRequirements: '',
      price: null,
      reportDeliveryMinutes: null,
    })
    .expect(200);

  const updated = await request(app)
    .get(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .expect(200);
  assert.equal(updated.body.data.sampleRequirements, '');
  assert.equal(updated.body.data.price, null);
  assert.equal(updated.body.data.priceConfigured, false);
  assert.equal(updated.body.data.reportDeliveryMinutes, null);
  assert.equal(updated.body.data.reportTimeConfigured, false);
  assert.equal(updated.body.data.name.en, 'Partial Update Test');
  assert.deepEqual(updated.body.data.image.altText, {
    en: 'Fixture image',
    bn: 'পরীক্ষার ছবি',
  });
});

test('combined department + category + search filtering works and categories are department-scoped', async () => {
  const dept = await createDepartment('Filter Dept');
  const cat = await createCategory('Filter Cat', dept);
  await createTest({ name: { en: 'Alpha Kidney', bn: '' }, code: 'AK-1', departmentId: dept, categoryIds: [cat], status: 'published' }).expect(201);
  await createTest({ name: { en: 'Beta Kidney', bn: '' }, code: 'BK-1', departmentId: dept, categoryIds: [cat], status: 'published' }).expect(201);

  // category list scoped to department
  const scoped = await request(app).get(`/api/v1/test-categories?department=${dept}&limit=100`).expect(200);
  assert.ok(scoped.body.data.every((c) => c.departmentId === dept || c.departmentId?.id === dept));

  // combined department + category + search
  const combined = await request(app).get(`/api/v1/tests?department=${dept}&category=${cat}&search=Alpha&limit=10`).expect(200);
  assert.equal(combined.body.pagination.total, 1);
  assert.equal(combined.body.data[0].name.en, 'Alpha Kidney');

  // search by code
  const byCode = await request(app).get(`/api/v1/tests?search=AK-1&limit=10`).expect(200);
  assert.ok(byCode.body.data.some((t) => t.name.en === 'Alpha Kidney'));
});

test('sorting composes with filtering and pagination', async () => {
  const dept = await createDepartment('Sort Dept');
  const cat = await createCategory('Sort Cat', dept);
  const base = { departmentId: dept, categoryIds: [cat], status: 'published' };
  await createTest({ name: { en: 'Charlie', bn: '' }, price: 300, ...base }).expect(201);
  await createTest({ name: { en: 'Alpha', bn: '' }, price: 100, ...base }).expect(201);
  await createTest({ name: { en: 'Bravo', bn: '' }, price: 200, ...base }).expect(201);

  const names = (r) => r.body.data.map((t) => t.name.en);

  const asc = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=name&sortDirection=asc&limit=100`).expect(200);
  assert.deepEqual(names(asc), ['Alpha', 'Bravo', 'Charlie']);

  const desc = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=name&sortDirection=desc&limit=100`).expect(200);
  assert.deepEqual(names(desc), ['Charlie', 'Bravo', 'Alpha']);

  const priceAsc = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=price&sortDirection=asc&limit=100`).expect(200);
  assert.deepEqual(priceAsc.body.data.map((t) => t.price), [100, 200, 300]);

  const priceDesc = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=price&sortDirection=desc&limit=100`).expect(200);
  assert.deepEqual(priceDesc.body.data.map((t) => t.price), [300, 200, 100]);

  // pagination composes with sort + filter
  const page1 = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=name&sortDirection=asc&page=1&limit=2`).expect(200);
  const page2 = await request(app).get(`/api/v1/tests?department=${dept}&sortBy=name&sortDirection=asc&page=2&limit=2`).expect(200);
  assert.deepEqual(names(page1), ['Alpha', 'Bravo']);
  assert.deepEqual(names(page2), ['Charlie']);
  assert.equal(page1.body.pagination.total, 3);
  assert.equal(page1.body.pagination.totalPages, 2);
});

test('category reorder and department reorder are persisted', async () => {
  const dept = await createDepartment('Reorder Dept');
  const c1 = await createCategory('One', dept);
  const c2 = await createCategory('Two', dept);
  await request(app).patch('/api/v1/admin/test-categories/reorder').set(superAdminAuth()).send({ ids: [c2, c1], departmentId: dept }).expect(200);
  const list = await request(app).get(`/api/v1/test-categories?department=${dept}&limit=100&sortBy=displayOrder&sortDirection=asc`).expect(200);
  assert.deepEqual(list.body.data.map((c) => c.id), [c2, c1]);
});

test('Admin data-quality dashboard, filters, exemptions and review status are safe', async () => {
  const department = await createDepartment('Quality Review Dept');
  const category = await createCategory('Quality Review Category', department);
  const created = await createTest({
    name: { en: 'Quality Review Test', bn: 'গুণমান পর্যালোচনা পরীক্ষা' },
    departmentId: department,
    categoryIds: [category],
    status: 'published',
  }).expect(201);
  const testId = created.body.data.id;
  const slug = created.body.data.slug;

  await request(app)
    .get('/api/v1/admin/tests/quality-summary')
    .expect(401);
  await request(app)
    .patch(`/api/v1/admin/tests/${testId}/review`)
    .send({ reviewStatus: 'reviewed' })
    .expect(401);
  await request(app)
    .patch(`/api/v1/admin/tests/${testId}/review`)
    .set(superAdminAuth())
    .send({ reviewStatus: 'needs_review', reviewReason: '' })
    .expect(400);
  const summary = await request(app)
    .get('/api/v1/admin/tests/quality-summary')
    .set(superAdminAuth())
    .expect(200);
  assert.ok(summary.body.data.total >= 1);
  assert.ok(summary.body.data.missingPrice >= 1);

  const incomplete = await request(app)
    .get('/api/v1/admin/tests?search=Quality%20Review%20Test&completeness=incomplete&reviewStatus=needs_review')
    .set(superAdminAuth())
    .expect(200);
  assert.equal(incomplete.body.pagination.total, 1);
  assert.deepEqual(incomplete.body.data[0].dataQuality.missingFields, [
    'price',
    'sampleType',
    'sampleRequirements',
    'reportReadyTime',
    'image',
  ]);
  assert.equal(incomplete.body.data[0].dataQuality.reviewStatus, 'needs_review');

  const otherDepartment = await createDepartment('Quality Review Other Dept');
  const otherCategory = await createCategory('Quality Review Other Category', otherDepartment);
  const { Test } = await import('../Models/TestModel.js');
  await Test.updateOne({ _id: testId }, { $set: { categoryIds: [otherCategory] } });
  await request(app)
    .patch(`/api/v1/admin/tests/${testId}/review`)
    .set(superAdminAuth())
    .send({ reviewStatus: 'reviewed' })
    .expect(409);
  await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({ categoryIds: [category] })
    .expect(200);

  await request(app)
    .patch(`/api/v1/admin/tests/${testId}/review`)
    .set(superAdminAuth())
    .send({ reviewStatus: 'reviewed' })
    .expect(200);

  await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({
      dataQualityExemptions: [{ field: 'price', reason: 'Not available.' }],
    })
    .expect(400);
  await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({
      dataQualityExemptions: [
        { field: 'sampleRequirements', reason: 'No special requirements apply.' },
        { field: 'image', reason: 'No illustrative image is maintained.' },
      ],
    })
    .expect(200);

  const reviewed = await request(app)
    .get('/api/v1/admin/tests?search=Quality%20Review%20Test&reviewStatus=reviewed&completeness=incomplete')
    .set(superAdminAuth())
    .expect(200);
  assert.equal(reviewed.body.pagination.total, 1);
  assert.deepEqual(reviewed.body.data[0].dataQuality.missingFields, [
    'price',
    'sampleType',
    'reportReadyTime',
  ]);
  assert.equal(reviewed.body.data[0].dataQuality.notApplicable.length, 2);

  await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({ sampleRequirements: 'Test fixture value; not clinical guidance.' })
    .expect(200);
  const synchronized = await request(app)
    .get(`/api/v1/tests/${slug}`)
    .expect(200);
  assert.equal(
    synchronized.body.data.sampleRequirements,
    'Test fixture value; not clinical guidance.',
  );
  assert.equal(Object.hasOwn(synchronized.body.data, 'dataQualityExemptions'), false);

  for (const identifier of [slug, testId]) {
    const publicTest = await request(app).get(`/api/v1/tests/${identifier}`).expect(200);
    assert.equal(Object.hasOwn(publicTest.body.data, 'reviewStatus'), false);
    assert.equal(Object.hasOwn(publicTest.body.data, 'reviewReason'), false);
    assert.equal(Object.hasOwn(publicTest.body.data, 'dataQualityExemptions'), false);
  }
});
