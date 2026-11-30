// End-to-end API tests. They run against an in-memory MongoDB instance and use
// the real Better Auth configuration, so authentication and permissions are
// exercised rather than mocked.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;
let app;
let auth;
let mongoose;
let disconnectDatabase;
let closeAuthDatabase;

let superAdminToken;
let superAdminId;
let departmentId;
let doctorId;
let doctorSlug;
let categoryId;
let testId;
let contentUserId;
let contentUserToken;
let suspendedToken;

const superAdminAuth = () => ({ Authorization: `Bearer ${superAdminToken}` });

before(async () => {
  mongo = await MongoMemoryServer.create();

  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URL = mongo.getUri('primecare_test');
  process.env.DATABASE_NAME = 'primecare_test';
  process.env.BETTER_AUTH_SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
  process.env.BETTER_AUTH_URL = 'http://localhost:5000';
  process.env.ALLOW_BOOTSTRAP_SIGNUP = 'true';
  process.env.CORS_ORIGINS = [
    'http://localhost:3000',
    'https://prime-care-health-solutions.vercel.app',
    'https://prime-care-health-solutions-75bnlnr07-mehadeehassans-projects.vercel.app',
  ].join(',');
  // Empty values block Config/Env.js's dotenv load from restoring real .env
  // credentials during the test run.
  process.env.CLOUDINARY_CLOUD_NAME = '';
  process.env.CLOUDINARY_API_KEY = '';
  process.env.CLOUDINARY_API_SECRET = '';

  const database = await import('../Config/Database.js');
  mongoose = database.mongoose;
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
    body: {
      email: 'owner@example.com',
      password: 'SuperSecret123!',
      name: 'Site Owner',
    },
  });
  superAdminToken = signUp.token;
  superAdminId = signUp.user.id;

  const { UserRepository } = await import('../Repository/UserRepository.js');
  await UserRepository.updateRole(superAdminId, 'super_admin');

  assert.ok(superAdminToken, 'Better Auth should return a session token on sign-up');
});

after(async () => {
  await disconnectDatabase().catch(() => {});
  await closeAuthDatabase().catch(() => {});
  await mongo.stop();
});

test('health endpoint responds', async () => {
  const response = await request(app).get('/health').expect(200);
  assert.equal(response.body.success, true);
});

test('CORS allows only the configured Production, Preview, and local origins', async () => {
  const approvedOrigins = [
    'https://prime-care-health-solutions.vercel.app',
    'https://prime-care-health-solutions-75bnlnr07-mehadeehassans-projects.vercel.app',
    'http://localhost:3000',
  ];
  const preflights = [
    {
      path: '/api/v1/contact-messages',
      method: 'POST',
      headers: 'content-type',
    },
    {
      path: '/api/auth/sign-in/email',
      method: 'POST',
      headers: 'content-type',
    },
    {
      path: '/api/auth/get-session',
      method: 'GET',
      headers: 'authorization,content-type',
    },
  ];

  for (const origin of approvedOrigins) {
    for (const preflight of preflights) {
      const response = await request(app)
        .options(preflight.path)
        .set('Origin', origin)
        .set('Access-Control-Request-Method', preflight.method)
        .set('Access-Control-Request-Headers', preflight.headers)
        .expect(204);

      assert.equal(response.headers['access-control-allow-origin'], origin);
      assert.equal(response.headers['access-control-allow-credentials'], 'true');
      assert.match(response.headers.vary ?? '', /(?:^|,\s*)Origin(?:,|$)/i);
      assert.ok(response.headers['access-control-allow-methods'].includes(preflight.method));
      for (const header of preflight.headers.split(',')) {
        assert.ok(response.headers['access-control-allow-headers'].toLowerCase().includes(header));
      }
    }
  }
});

test('CORS rejects arbitrary Vercel and external origins without wildcard access', async () => {
  for (const origin of ['https://unapproved-preview.vercel.app', 'https://attacker.example']) {
    const response = await request(app)
      .options('/api/v1/contact-messages')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(403);

    assert.equal(response.body.message, 'Origin is not allowed by CORS.');
    assert.notEqual(response.headers['access-control-allow-origin'], '*');
    assert.notEqual(response.headers['access-control-allow-origin'], origin);
    assert.equal(response.headers['access-control-allow-credentials'], undefined);
  }
});

test('allowed browser origin does not bypass admin authentication', async () => {
  const origin = 'https://prime-care-health-solutions-75bnlnr07-mehadeehassans-projects.vercel.app';
  const response = await request(app)
    .get('/api/v1/admin/settings')
    .set('Origin', origin)
    .expect(401);

  assert.equal(response.headers['access-control-allow-origin'], origin);
  assert.equal(response.headers['access-control-allow-credentials'], 'true');
});

test('public doctors list starts empty and is paginated', async () => {
  const response = await request(app).get('/api/v1/doctors').expect(200);
  assert.equal(response.body.success, true);
  assert.deepEqual(response.body.data, []);
  assert.equal(response.body.pagination.total, 0);
});

test('public page listing is paginated and never returns drafts', async () => {
  const { Page } = await import('../Models/PageModel.js');
  const suffix = Date.now().toString();
  const publishedSlug = `seo-public-page-${suffix}`;
  const draftSlug = `seo-draft-page-${suffix}`;

  await Page.create([
    {
      title: { en: 'Public page', bn: 'প্রকাশিত পৃষ্ঠা' },
      slug: publishedSlug,
      status: 'published',
      type: 'custom',
      createdBy: 'internal-user-id',
      updatedBy: 'internal-user-id',
    },
    {
      title: { en: 'Draft page', bn: 'খসড়া পৃষ্ঠা' },
      slug: draftSlug,
      status: 'draft',
      type: 'custom',
    },
  ]);

  try {
    const response = await request(app)
      .get('/api/v1/pages?status=draft&page=1&limit=1')
      .expect(200);

    assert.equal(response.body.pagination.total, 1);
    assert.deepEqual(response.body.data.map((page) => page.slug), [publishedSlug]);
    assert.equal(response.body.data[0].createdBy, undefined);
    assert.equal(response.body.data[0].updatedBy, undefined);
  } finally {
    await Page.deleteMany({ slug: { $in: [publishedSlug, draftSlug] } });
  }
});

test('public contact form accepts a valid message', async () => {
  const response = await request(app)
    .post('/api/v1/contact-messages')
    .send({
      name: 'A Patient',
      email: 'patient@example.com',
      subject: 'Appointment',
      message: 'I would like to book a diagnostic test.',
    })
    .expect(201);

  assert.equal(response.body.success, true);
  assert.equal(response.body.data.received, true);

  const filteredMessages = await request(app)
    .get('/api/v1/admin/contact-messages?search=patient@example.com&from=2020-01-01&to=2100-01-01')
    .set(superAdminAuth())
    .expect(200);
  assert.equal(filteredMessages.body.pagination.total, 1);
});

test('public contact form rejects invalid input', async () => {
  const response = await request(app)
    .post('/api/v1/contact-messages')
    .send({ name: 'A Patient', email: 'not-an-email', subject: 'Hi', message: 'short' })
    .expect(400);

  assert.equal(response.body.success, false);
  assert.match(response.body.message, /email/i);
});

test('translation catalogs are public, editable by permission, and preserve ICU messages', async () => {
  const { Translation } = await import('../Models/TranslationModel.js');
  await Translation.create({
    key: 'messages',
    messages: {
      en: { common: { count: '{count, plural, one {# item} other {# items}}' } },
      bn: { common: { count: '{count, plural, one {#টি} other {#টি}}' } },
    },
    sourceHash: 'test',
  });

  const english = await request(app).get('/api/v1/translations/en').expect(200);
  assert.equal(english.body.data.locale, 'en');
  assert.equal(
    english.body.data.messages.common.count,
    '{count, plural, one {# item} other {# items}}',
  );
  assert.match(english.headers['cache-control'], /max-age=60/);
  await request(app).get('/api/v1/translations/fr').expect(400);

  await request(app).get('/api/v1/admin/translations').expect(401);
  await request(app)
    .put('/api/v1/admin/translations')
    .set(superAdminAuth())
    .send({
      messages: {
        en: { common: { count: '{count, plural, one {# item} other {# items}}' } },
        bn: { common: { count: '{count, plural, one {#টি} other {#টি}}' } },
      },
    })
    .expect(200);

  const bangla = await request(app).get('/api/v1/translations/bn').expect(200);
  assert.equal(
    bangla.body.data.messages.common.count,
    '{count, plural, one {#টি} other {#টি}}',
  );
  await request(app)
    .put('/api/v1/admin/translations')
    .set(superAdminAuth())
    .send({ messages: { en: { common: { count: 'Count' } }, bn: { common: {} } } })
    .expect(400);
});

test('admin API rejects requests without a session', async () => {
  const response = await request(app).get('/api/v1/admin/dashboard').expect(401);
  assert.equal(response.body.success, false);
});

test('admin dashboard works for a super admin', async () => {
  const response = await request(app)
    .get('/api/v1/admin/dashboard')
    .set(superAdminAuth())
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(response.body.data.counts);
  assert.equal(response.body.data.counts.messages.total, 1);
});

test('departments can be created and listed', async () => {
  const created = await request(app)
    .post('/api/v1/admin/departments')
    .set(superAdminAuth())
    .send({
      name: { en: 'Cardiology', bn: 'কার্ডিওলজি' },
      image: { url: 'https://res.cloudinary.com/test-cloud/image/upload/clinic-care.jpg', publicId: '' },
    })
    .expect(201);

  departmentId = created.body.data.id;
  assert.equal(created.body.data.slug, 'cardiology');
  assert.equal(created.body.data.image.url, 'https://res.cloudinary.com/test-cloud/image/upload/clinic-care.jpg');

  const list = await request(app)
    .get('/api/v1/admin/departments')
    .set(superAdminAuth())
    .expect(200);
  assert.equal(list.body.pagination.total, 1);
});

test('doctor lifecycle: draft, publish, public detail', async () => {
  const created = await request(app)
    .post('/api/v1/admin/doctors')
    .set(superAdminAuth())
    .send({
      name: { en: 'Dr. Ayesha Rahman', bn: 'ডা. আয়েশা রহমান' },
      department: departmentId,
      designation: { en: 'Consultant' },
      specialization: { en: 'Interventional cardiology' },
    })
    .expect(201);

  doctorId = created.body.data.id;
  doctorSlug = created.body.data.slug;
  assert.equal(created.body.data.status, 'draft');

  const hidden = await request(app).get('/api/v1/doctors').expect(200);
  assert.equal(hidden.body.pagination.total, 0);

  await request(app)
    .patch(`/api/v1/admin/doctors/${doctorId}/status`)
    .set(superAdminAuth())
    .send({ status: 'published' })
    .expect(200);

  const publicList = await request(app).get('/api/v1/doctors').expect(200);
  assert.equal(publicList.body.pagination.total, 1);

  const detail = await request(app).get(`/api/v1/doctors/${doctorSlug}`).expect(200);
  assert.equal(detail.body.data.name.en, 'Dr. Ayesha Rahman');
  assert.equal(detail.body.data.department.slug, 'cardiology');
});

test('tests without a code do not collide on the sparse unique index', async () => {
  const department = await request(app)
    .post('/api/v1/admin/departments')
    .set(superAdminAuth())
    .send({ name: { en: 'Clinical Hematology' } })
    .expect(201);
  const category = await request(app)
    .post('/api/v1/admin/test-categories')
    .set(superAdminAuth())
    .send({ name: { en: 'Haematology' }, departmentId: department.body.data.id })
    .expect(201);
  categoryId = category.body.data.id;
  const secondCategory = await request(app)
    .post('/api/v1/admin/test-categories')
    .set(superAdminAuth())
    .send({ name: { en: 'Blood Cell Analysis' }, departmentId: department.body.data.id })
    .expect(201);
  await request(app).patch('/api/v1/admin/test-categories/reorder')
    .set(superAdminAuth())
    .send({ ids: [secondCategory.body.data.id, categoryId], departmentId: department.body.data.id })
    .expect(200);

  const first = await request(app)
    .post('/api/v1/admin/tests')
    .set(superAdminAuth())
    .send({
      name: { en: 'Complete Blood Count' },
      departmentId: department.body.data.id,
      category: categoryId,
      categoryIds: [categoryId, secondCategory.body.data.id],
      price: 500,
      status: 'published',
      image: { url: 'https://res.cloudinary.com/test-cloud/image/upload/diagnostic-01.jpg', publicId: '' },
    })
    .expect(201);
  testId = first.body.data.id;
  assert.equal(first.body.data.image.url, 'https://res.cloudinary.com/test-cloud/image/upload/diagnostic-01.jpg');
  assert.equal(first.body.data.categoryIds.length, 2);

  await request(app)
    .post('/api/v1/admin/tests')
    .set(superAdminAuth())
    .send({
      name: { en: 'Blood Sugar' },
      departmentId: department.body.data.id,
      category: categoryId,
      price: 150,
      availability: false,
    })
    .expect(201);

  const list = await request(app).get('/api/v1/admin/tests').set(superAdminAuth()).expect(200);
  assert.equal(list.body.pagination.total, 2);
  const secondTestId = list.body.data.find((item) => item.name.en === 'Blood Sugar').id;
  await request(app)
    .patch(`/api/v1/admin/tests/${secondTestId}/status`)
    .set(superAdminAuth())
    .send({ status: 'archived' })
    .expect(200);

  const dashboardCounts = (await request(app)
    .get('/api/v1/admin/dashboard')
    .set(superAdminAuth())
    .expect(200)).body.data.counts;
  assert.equal(dashboardCounts.tests, 2);
  assert.deepEqual(dashboardCounts.testStatuses, { published: 1, draft: 0, archived: 1 });
  assert.deepEqual(dashboardCounts.testAvailability, { available: 1, unavailable: 1 });

  const filtered = await request(app).get(`/api/v1/tests?category=${secondCategory.body.data.id}`).expect(200);
  assert.equal(filtered.body.pagination.total, 1);
  const reordered = await request(app).patch('/api/v1/admin/tests/reorder').set(superAdminAuth()).send({ ids: [list.body.data[1].id, list.body.data[0].id] }).expect(200);
  assert.equal(reordered.body.data.reordered, 2);
  const afterReorder = await request(app).get('/api/v1/admin/tests').set(superAdminAuth()).expect(200);
  assert.equal(afterReorder.body.data[0].id, list.body.data[1].id);
});

test('discount price cannot exceed the regular price', async () => {
  const response = await request(app)
    .patch(`/api/v1/admin/tests/${testId}`)
    .set(superAdminAuth())
    .send({ discountPrice: 900 })
    .expect(400);

  assert.match(response.body.message, /discount/i);
});

test('FAQ publishing controls public visibility', async () => {
  const created = await request(app)
    .post('/api/v1/admin/faqs')
    .set(superAdminAuth())
    .send({
      question: { en: 'Do I need an appointment?' },
      answer: { en: 'Walk-ins are welcome, but booking saves time.' },
    })
    .expect(201);

  const hidden = await request(app).get('/api/v1/faqs').expect(200);
  assert.equal(hidden.body.pagination.total, 0);

  await request(app)
    .patch(`/api/v1/admin/faqs/${created.body.data.id}/status`)
    .set(superAdminAuth())
    .send({ status: 'published' })
    .expect(200);

  const visible = await request(app).get('/api/v1/faqs').expect(200);
  assert.equal(visible.body.pagination.total, 1);
});

test('public settings expose only public fields', async () => {
  const response = await request(app).get('/api/v1/settings/public').expect(200);
  assert.equal(response.body.data.centerName, 'PrimeCare Health Solutions');
  assert.equal(response.body.data.testCatalogDefaultSort, 'recommended');
  assert.equal(response.body.data.updatedBy, undefined);
});

test('settings can be updated by a super admin', async () => {
  const response = await request(app)
    .patch('/api/v1/admin/settings')
    .set(superAdminAuth())
    .send({ phone: '+8801700000000', testCatalogDefaultSort: 'fastest-report' })
    .expect(200);

  assert.equal(response.body.data.phone, '+8801700000000');
  assert.equal(response.body.data.testCatalogDefaultSort, 'fastest-report');
});

test('homepage can be read publicly and updated by a super admin', async () => {
  const beforeUpdate = await request(app).get('/api/v1/homepage').expect(200);
  assert.equal(beforeUpdate.body.data.key, 'homepage');

  const updated = await request(app)
    .patch('/api/v1/admin/homepage')
    .set(superAdminAuth())
    .send({
      hero: {
        title: { en: 'Welcome to PrimeCare' },
        secondaryCtaLabel: { en: 'Explore tests', bn: 'টেস্ট দেখুন' },
        secondaryCtaLink: '/tests',
      },
      about: { overview: { en: 'Diagnostic testing and patient guidance.', bn: 'ডায়াগনস্টিক পরীক্ষা ও রোগী নির্দেশনা।' } },
      healthPackages: [{
        slug: 'api-test-package', name: { en: 'API Test Package', bn: 'এপিআই টেস্ট প্যাকেজ' },
        audience: { en: 'Adults', bn: 'প্রাপ্তবয়স্ক' }, description: { en: 'A grouped test offer.', bn: 'একটি সমন্বিত পরীক্ষা প্যাকেজ।' },
        details: { en: 'Includes the created test.', bn: 'তৈরি করা পরীক্ষাটি অন্তর্ভুক্ত।' },
        image: { url: 'https://res.cloudinary.com/test-cloud/image/upload/package.jpg', publicId: '' }, tests: [testId], price: 100, discountPrice: null,
        status: 'published', displayOrder: 1,
      }],
      doctorHeroSlides: [{
        doctor: doctorId,
        description: { en: 'Cardiology appointments and profile information.', bn: 'হৃদ্‌রোগ বিভাগের অ্যাপয়েন্টমেন্ট ও প্রোফাইল তথ্য।' },
        enabled: true,
        displayOrder: 0,
      }],
      navigation: [{
        label: { en: 'Doctors', bn: 'চিকিৎসক' },
        href: '/doctors',
        enabled: true,
        displayOrder: 0,
      }],
    })
    .expect(200);

  assert.equal(updated.body.data.hero.title.en, 'Welcome to PrimeCare');
  assert.equal(updated.body.data.hero.secondaryCtaLabel.en, 'Explore tests');
  assert.equal(updated.body.data.about.overview.en, 'Diagnostic testing and patient guidance.');
  assert.equal(updated.body.data.healthPackages[0].tests[0].id, testId);
  assert.equal(updated.body.data.doctorHeroSlides[0].doctor.id, doctorId);
  assert.equal(updated.body.data.doctorHeroSlides[0].description.en, 'Cardiology appointments and profile information.');
  assert.equal(updated.body.data.navigation[0].href, '/doctors');
  assert.equal(updated.body.data.navigation[0].label.bn, 'চিকিৎসক');
  const publicHomepage = await request(app).get('/api/v1/homepage').expect(200);
  assert.equal(publicHomepage.body.data.healthPackages[0].name.en, 'API Test Package');
  assert.equal(publicHomepage.body.data.healthPackages[0].tests[0].id, testId);
  assert.equal(publicHomepage.body.data.doctorHeroSlides.length, 1);
  assert.equal(publicHomepage.body.data.navigation[0].href, '/doctors');
  await request(app)
    .patch('/api/v1/admin/homepage')
    .set(superAdminAuth())
    .send({ navigation: [{ label: { en: 'External' }, href: 'https://example.test', enabled: true }] })
    .expect(400);
  await request(app)
    .patch('/api/v1/admin/homepage')
    .set(superAdminAuth())
    .send({ doctorHeroSlides: [{ doctor: doctorId, enabled: false, displayOrder: 0 }] })
    .expect(200);
  const disabledHero = await request(app).get('/api/v1/homepage').expect(200);
  assert.equal(disabledHero.body.data.doctorHeroSlides.length, 0);
  await request(app)
    .patch('/api/v1/admin/homepage')
    .set(superAdminAuth())
    .send({ healthPackages: [{
      slug: 'invalid-reference-package', name: { en: 'Invalid package' },
      image: { url: 'https://res.cloudinary.com/test-cloud/image/upload/test.jpg', publicId: '' }, tests: ['000000000000000000000000'],
      price: 100, status: 'published',
    }] })
    .expect(400);
});

test('image upload returns 503 when Cloudinary is not configured', async () => {
  const response = await request(app)
    .post('/api/v1/admin/uploads/image')
    .set(superAdminAuth())
    .field('folder', 'gallery')
    .attach('image', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/nXcAAAAASUVORK5CYII=', 'base64'), {
      filename: 'test.png',
      contentType: 'image/png',
    })
    .expect(503);

  assert.match(response.body.message, /not configured/i);
});

test('image upload rejects content whose bytes do not match its declared MIME type', async () => {
  const response = await request(app)
    .post('/api/v1/admin/uploads/image')
    .set(superAdminAuth())
    .field('folder', 'gallery')
    .attach('image', Buffer.from('not an image'), {
      filename: 'test.png',
      contentType: 'image/png',
    })
    .expect(400);

  assert.match(response.body.message, /contents do not match/i);
});

test('Cloudinary deletion refuses an image still referenced by a test', async () => {
  const publicId = 'primecare/tests/referenced-image';
  const { Test } = await import('../Models/TestModel.js');
  await Test.updateOne({ _id: testId }, { $set: { 'image.publicId': publicId } });

  const response = await request(app)
    .delete('/api/v1/admin/uploads/image')
    .set(superAdminAuth())
    .send({ publicId })
    .expect(409);

  assert.match(response.body.message, /still referenced/i);
});

test('user management and custom role permissions', async () => {
  const role = await request(app)
    .post('/api/v1/admin/roles')
    .set(superAdminAuth())
    .send({
      name: 'content_editor',
      label: 'Content Editor',
      permissions: ['doctors.view', 'tests.view'],
    })
    .expect(201);
  assert.equal(role.body.data.name, 'content_editor');

  const created = await request(app)
    .post('/api/v1/admin/users')
    .set(superAdminAuth())
    .send({
      name: 'Content Editor',
      email: 'editor@example.com',
      password: 'EditorPass123!',
      role: 'content_editor',
    })
    .expect(201);
  contentUserId = created.body.data.id;
  assert.equal(created.body.data.role, 'content_editor');

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .send({ email: 'editor@example.com', password: 'EditorPass123!' })
    .expect(200);
  contentUserToken = signIn.body.token || signIn.headers['set-auth-token'];
  assert.ok(contentUserToken);

  const editorAuth = { Authorization: `Bearer ${contentUserToken}` };

  await request(app).get('/api/v1/admin/doctors').set(editorAuth).expect(200);
  await request(app).get('/api/v1/admin/tests').set(editorAuth).expect(200);
  await request(app).post('/api/v1/admin/tests').set(editorAuth).send({}).expect(403);
  await request(app).patch(`/api/v1/admin/tests/${testId}`).set(editorAuth).send({}).expect(403);
  await request(app).delete(`/api/v1/admin/tests/${testId}`).set(editorAuth).expect(403);
  await request(app).patch(`/api/v1/admin/tests/${testId}/review`).set(editorAuth).send({}).expect(403);
  await request(app).post('/api/v1/admin/uploads/image').set(editorAuth).expect(403);
  await request(app).get('/api/v1/admin/translations').set(editorAuth).expect(403);

  await request(app)
    .post('/api/v1/admin/roles')
    .set(superAdminAuth())
    .send({
      name: 'account_manager',
      label: 'Account Manager',
      permissions: ['roles.update', 'users.update'],
    })
    .expect(201);
  await request(app)
    .post('/api/v1/admin/users')
    .set(superAdminAuth())
    .send({
      name: 'Account Manager',
      email: 'account-manager@example.com',
      password: 'ManagerPass123!',
      role: 'account_manager',
    })
    .expect(201);
  const managerSignIn = await request(app)
    .post('/api/auth/sign-in/email')
    .send({ email: 'account-manager@example.com', password: 'ManagerPass123!' })
    .expect(200);
  const managerToken = managerSignIn.body.token || managerSignIn.headers['set-auth-token'];
  const managerAuth = { Authorization: `Bearer ${managerToken}` };

  const roleEscalation = await request(app)
    .put('/api/v1/admin/roles/account_manager/permissions')
    .set(managerAuth)
    .send({ permissions: ['roles.update', 'users.update', 'settings.update'] });
  assert.equal(roleEscalation.status, 403, JSON.stringify(roleEscalation.body));
  await request(app)
    .patch(`/api/v1/admin/users/${contentUserId}/role`)
    .set(managerAuth)
    .send({ role: 'super_admin' })
    .expect(403);

  const forbidden = await request(app)
    .post('/api/v1/admin/doctors')
    .set(editorAuth)
    .send({ name: { en: 'Dr. Not Allowed' } })
    .expect(403);
  assert.equal(forbidden.body.success, false);

  await request(app)
    .patch(`/api/v1/admin/users/${contentUserId}/suspend`)
    .set(superAdminAuth())
    .send({ reason: 'Testing suspension' })
    .expect(200);

  const suspended = await request(app)
    .get('/api/v1/admin/me')
    .set(editorAuth);
  assert.ok([401, 403].includes(suspended.status));

  await request(app)
    .patch(`/api/v1/admin/users/${contentUserId}/activate`)
    .set(superAdminAuth())
    .expect(200);
});

test('Better Auth admin endpoints are protected by the permission gate', async () => {
  await request(app)
    .get('/api/auth/admin/list-users')
    .set(superAdminAuth())
    .expect(200);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .send({ email: 'editor@example.com', password: 'EditorPass123!' })
    .expect(200);
  const editorToken = signIn.body.token || signIn.headers['set-auth-token'];
  assert.ok(editorToken);

  await request(app)
    .get('/api/auth/admin/list-users')
    .set({ Authorization: `Bearer ${editorToken}` })
    .expect(403);

  await request(app)
    .post('/api/auth/admin/remove-user')
    .set(superAdminAuth())
    .send({ userId: 'anything' })
    .expect(403);
});

test('a separate user session can sign out', async () => {
  const created = await request(app)
    .post('/api/v1/admin/users')
    .set(superAdminAuth())
    .send({
      name: 'Temp User',
      email: 'temp@example.com',
      password: 'TempPass123!',
      role: 'admin',
    })
    .expect(201);
  assert.ok(created.body.data.id);

  const signIn = await request(app)
    .post('/api/auth/sign-in/email')
    .send({ email: 'temp@example.com', password: 'TempPass123!' })
    .expect(200);
  suspendedToken = signIn.body.token || signIn.headers['set-auth-token'];
  assert.ok(suspendedToken);

  await request(app)
    .get('/api/v1/admin/me')
    .set({ Authorization: `Bearer ${suspendedToken}` })
    .expect(200);

  await request(app)
    .post('/api/v1/admin/logout')
    .set({ Authorization: `Bearer ${suspendedToken}` })
    .expect(200);

  await request(app)
    .get('/api/v1/admin/me')
    .set({ Authorization: `Bearer ${suspendedToken}` })
    .expect(401);
});

test('activity logs record admin actions', async () => {
  const response = await request(app)
    .get('/api/v1/admin/activity-logs')
    .set(superAdminAuth())
    .expect(200);

  assert.equal(response.body.success, true);
  assert.ok(response.body.pagination.total > 0);

  const filtered = await request(app)
    .get(`/api/v1/admin/activity-logs?actorId=${superAdminId}&from=2020-01-01&to=2100-01-01`)
    .set(superAdminAuth())
    .expect(200);
  assert.ok(filtered.body.data.length > 0);
  assert.ok(filtered.body.data.every((log) => log.actorId === superAdminId));
});

test('unknown routes return a consistent 404', async () => {
  const response = await request(app).get('/api/v1/does-not-exist').expect(404);
  assert.equal(response.body.success, false);
  assert.match(response.body.message, /not found/i);
});

test('patient testimonials require consent, stay private and follow separate approval/publication actions', async () => {
  const { validatePublicTestimonial } = await import('../Validation/TestimonialValidation.js');
  const base = { name: '  Patient One  ', rating: 5, message: '  A clear and comfortable visit.  ', email: 'person@example.com', publicationConsent: true, locale: 'en' };
  assert.ok(validatePublicTestimonial({ ...base, name: ' ' }).error);
  assert.ok(validatePublicTestimonial({ ...base, rating: 6 }).error);
  assert.ok(validatePublicTestimonial({ ...base, message: '   ' }).error);
  assert.ok(validatePublicTestimonial({ ...base, email: 'not-an-email' }).error);
  assert.ok(validatePublicTestimonial({ ...base, publicationConsent: false }).error);

  await request(app).get('/api/v1/admin/testimonials').expect(401);
  await request(app).patch('/api/v1/admin/testimonials/000000000000000000000001/moderation').send({ status: 'approved' }).expect(401);
  const rejectedMassAssignment = await request(app)
    .post('/api/v1/testimonials')
    .send({ ...base, status: 'approved', isVisible: true, reviewedBy: 'attacker', featured: true });
  assert.equal(rejectedMassAssignment.status, 400);
  const submission = await request(app).post('/api/v1/testimonials').send(base).expect(201);
  assert.deepEqual(submission.body.data, { status: 'pending' });
  assert.equal(JSON.stringify(submission.body).includes(base.email), false);

  const { Testimonial } = await import('../Models/TestimonialModel.js');
  const created = await Testimonial.findOne({ source: 'patient', name: 'Patient One' }).select('+email');
  assert.ok(created);
  assert.equal(created.email, base.email);
  assert.equal(created.status, 'pending');
  assert.equal(created.isVisible, false);
  assert.equal(created.publicationConsent, true);

  const pendingList = await request(app).get('/api/v1/testimonials').expect(200);
  assert.equal(pendingList.body.data.some((item) => item.id === String(created._id)), false);
  await request(app).patch(`/api/v1/admin/testimonials/${created.id}/moderation`).set(superAdminAuth()).send({ isVisible: true }).expect(409);
  const approved = await request(app).patch(`/api/v1/admin/testimonials/${created.id}/moderation`).set(superAdminAuth()).send({ status: 'approved' }).expect(200);
  assert.equal(approved.body.data.status, 'approved');
  assert.equal(approved.body.data.isVisible, false, 'approval must not publish');
  const stillHidden = await request(app).get('/api/v1/testimonials').expect(200);
  assert.equal(stillHidden.body.data.some((item) => item.id === String(created._id)), false);

  const published = await request(app).patch(`/api/v1/admin/testimonials/${created.id}/moderation`).set(superAdminAuth()).send({ isVisible: true }).expect(200);
  assert.equal(published.body.data.isVisible, true);
  const publicList = await request(app).get('/api/v1/testimonials').expect(200);
  const publicItem = publicList.body.data.find((item) => item.id === String(created._id));
  assert.ok(publicItem);
  assert.equal(JSON.stringify(publicItem).includes(base.email), false);
  assert.equal('status' in publicItem, false);
  assert.equal('publicationConsent' in publicItem, false);

  const unpublished = await request(app).patch(`/api/v1/admin/testimonials/${created.id}/moderation`).set(superAdminAuth()).send({ isVisible: false }).expect(200);
  assert.equal(unpublished.body.data.status, 'approved', 'unpublishing retains approval');
  assert.equal(unpublished.body.data.isVisible, false);
  const removed = await request(app).get('/api/v1/testimonials').expect(200);
  assert.equal(removed.body.data.some((item) => item.id === String(created._id)), false);

  const hiddenRecords = await Testimonial.create([
    { name: 'Rejected Patient', message: { en: 'A review kept private.', bn: '' }, rating: 2, status: 'rejected', publicationConsent: true, source: 'patient', isVisible: true },
    { name: 'Unconsented Admin Record', message: { en: 'A legacy record.', bn: '' }, rating: 4, status: 'approved', publicationConsent: false, isVisible: true },
  ]);
  const finalPublic = await request(app).get('/api/v1/testimonials').expect(200);
  assert.equal(finalPublic.body.data.some((item) => hiddenRecords.some((record) => item.id === String(record._id))), false);
  const { Homepage } = await import('../Models/HomepageModel.js');
  await Homepage.updateOne(
    { key: 'homepage' },
    { $set: { testimonials: [created._id, ...hiddenRecords.map((record) => record._id)] } },
  );
  const homepage = await request(app).get('/api/v1/homepage').expect(200);
  assert.deepEqual(homepage.body.data.testimonials, [], 'homepage references are filtered by approval, publication and consent');
  await request(app).get('/api/v1/admin/testimonials/stats').set(superAdminAuth()).expect(200);

  const previousTrustProxy = app.get('trust proxy');
  app.set('trust proxy', 1); // Test distinct clients; application config is restored immediately.
  try {
    for (let index = 0; index < 5; index += 1) {
      await request(app)
        .post('/api/v1/testimonials')
        .set('X-Forwarded-For', '198.51.100.44')
        .send({ ...base, name: `Rate Limit ${index}`, message: `A unique review message number ${index}.` })
        .expect(201);
    }
    await request(app)
      .post('/api/v1/testimonials')
      .set('X-Forwarded-For', '198.51.100.44')
      .send({ ...base, name: 'Rate Limit Excess', message: 'This sixth message should be limited.' })
      .expect(429);
  } finally {
    app.set('trust proxy', previousTrustProxy);
  }
});

test('testimonial moderation filters, internal notes and admin-authored reviews stay protected', async () => {
  const client = '198.51.100.70';
  const submissions = [
    { name: 'Filter Five', rating: 5, message: 'A five star review for filter coverage.' },
    { name: 'Filter Three', rating: 3, message: 'A three star review for filter coverage.' },
    { name: 'Filter One', rating: 1, message: 'A one star review for filter coverage.' },
  ];
  for (const submission of submissions) {
    await request(app)
      .post('/api/v1/testimonials')
      .set('X-Forwarded-For', client)
      .send({ ...submission, publicationConsent: true, locale: 'en' })
      .expect(201);
  }

  const { Testimonial } = await import('../Models/TestimonialModel.js');
  const five = await Testimonial.findOne({ name: 'Filter Five' });
  const one = await Testimonial.findOne({ name: 'Filter One' });
  assert.ok(five && one);

  const byRating = await request(app)
    .get('/api/v1/admin/testimonials?rating=5')
    .set(superAdminAuth())
    .expect(200);
  assert.ok(byRating.body.data.every((item) => item.rating === 5));
  assert.ok(byRating.body.data.some((item) => item.id === String(five._id)));
  assert.equal(byRating.body.data.some((item) => item.id === String(one._id)), false);

  const recentFrom = new Date(Date.now() - 60_000).toISOString();
  const recentTo = new Date(Date.now() + 60_000).toISOString();
  const byDate = await request(app)
    .get(`/api/v1/admin/testimonials?from=${encodeURIComponent(recentFrom)}&to=${encodeURIComponent(recentTo)}`)
    .set(superAdminAuth())
    .expect(200);
  assert.ok(byDate.body.data.some((item) => item.id === String(five._id)));
  const future = await request(app)
    .get(`/api/v1/admin/testimonials?from=${encodeURIComponent(new Date(Date.now() + 86_400_000).toISOString())}`)
    .set(superAdminAuth())
    .expect(200);
  assert.equal(future.body.data.some((item) => item.id === String(five._id)), false);

  await request(app)
    .patch(`/api/v1/admin/testimonials/${five._id}/notes`)
    .send({ moderationNotes: 'Internal only note.' })
    .expect(401);
  const notes = await request(app)
    .patch(`/api/v1/admin/testimonials/${five._id}/notes`)
    .set(superAdminAuth())
    .send({ moderationNotes: 'Internal only note.' })
    .expect(200);
  assert.equal(notes.body.data.moderationNotes, 'Internal only note.');
  await request(app)
    .patch(`/api/v1/admin/testimonials/${five._id}/notes`)
    .set(superAdminAuth())
    .send({ moderationNotes: 'Note', isVisible: true })
    .expect(400);

  const adminList = await request(app)
    .get('/api/v1/admin/testimonials?search=Filter%20Five')
    .set(superAdminAuth())
    .expect(200);
  assert.equal(adminList.body.data[0].moderationNotes, 'Internal only note.');
  assert.equal(JSON.stringify(adminList.body.data).includes('Internal only note.'), true);

  const publicList = await request(app).get('/api/v1/testimonials').expect(200);
  const publicPayload = JSON.stringify(publicList.body);
  assert.equal(publicPayload.includes('Internal only note.'), false);
  assert.equal(publicPayload.includes('rejectionReason'), false);
  assert.equal(publicPayload.includes('publicationConsent'), false);

  await request(app)
    .post('/api/v1/admin/testimonials')
    .set(superAdminAuth())
    .send({
      name: 'Admin Authored Review',
      message: { en: 'An administrator-authored review.', bn: 'অ্যাডমিনের তৈরি মতামত।' },
      rating: 4,
    })
    .expect(400);

  const adminCreated = await request(app)
    .post('/api/v1/admin/testimonials')
    .set(superAdminAuth())
    .send({
      name: 'Admin Authored Review',
      message: { en: 'An administrator-authored review.', bn: 'অ্যাডমিনের তৈরি মতামত।' },
      rating: 4,
      publicationConsent: true,
    })
    .expect(201);
  assert.equal(adminCreated.body.data.status, 'pending');
  assert.equal(adminCreated.body.data.isVisible, false);
  assert.equal(adminCreated.body.data.publicationConsent, true);

  const approved = await request(app)
    .patch(`/api/v1/admin/testimonials/${adminCreated.body.data.id}/moderation`)
    .set(superAdminAuth())
    .send({ status: 'approved' })
    .expect(200);
  assert.equal(approved.body.data.isVisible, false, 'admin approval must not publish');
  const published = await request(app)
    .patch(`/api/v1/admin/testimonials/${adminCreated.body.data.id}/moderation`)
    .set(superAdminAuth())
    .send({ isVisible: true })
    .expect(200);
  assert.equal(published.body.data.isVisible, true);
  const hiddenAgain = await request(app)
    .patch(`/api/v1/admin/testimonials/${adminCreated.body.data.id}/moderation`)
    .set(superAdminAuth())
    .send({ isVisible: false })
    .expect(200);
  assert.equal(hiddenAgain.body.data.status, 'approved');
  assert.equal(hiddenAgain.body.data.isVisible, false);

  const cleared = await request(app)
    .patch(`/api/v1/admin/testimonials/${five._id}/notes`)
    .set(superAdminAuth())
    .send({ moderationNotes: '' })
    .expect(200);
  assert.equal(cleared.body.data.moderationNotes, '');
});
