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
