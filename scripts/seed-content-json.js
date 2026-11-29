import 'dotenv/config';
import { access, readFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertAtlasMigrationEnvironment, assertLocalDemoEnvironment } from './demo-safety.js';

const SOURCE_ACTOR = {
  id: 'primecare-content-source',
  name: 'PrimeCare content import',
  email: '',
  role: 'super_admin',
};
const sourcePath = resolve(dirname(fileURLToPath(import.meta.url)), '../data/primecare-site-content.json');
const frontendPublic = resolve(dirname(fileURLToPath(import.meta.url)), '../../frontend/public');
const validateOnly = process.argv.includes('--validate-only');
const atlasMigration = process.argv.includes('--atlas');
const PLACEHOLDER_ID = '000000000000000000000000';
const DEFAULT_SECTION_ORDER = ['hero', 'featuredDoctors', 'featuredTests', 'departments', 'services', 'healthPackages', 'about', 'whyChooseUs', 'facilities', 'gallery', 'testimonials', 'faq'];
const DEFAULT_MAP_LINK = 'https://www.google.com/maps/search/?api=1&query=Kazi+Tower+60+SSK+Road+Feni+3900+Bangladesh';

function checked(validate, payload, label) {
  const result = validate(payload);
  if (result.error) throw new Error(`${label}: ${result.error}`);
  return result.value;
}

function add(counts, collection, action) {
  counts[collection] ??= { created: 0, updated: 0, reused: 0 };
  counts[collection][action] = (counts[collection][action] ?? 0) + 1;
}

function comparable(value) {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value.toHexString === 'function') return value.toHexString();
  if (Array.isArray(value)) return value.map(comparable);
  if (value && value._id && value.constructor?.modelName) return comparable(value._id);
  if (value && typeof value.toObject === 'function') {
    const object = value.toObject({ depopulate: true, virtuals: false, transform: false });
    // Embedded homepage packages receive generated Mongo ids. Those ids are
    // storage metadata, not part of the JSON source identity, so ignore them
    // when determining whether a repeat seed needs to write anything.
    if (object && typeof object === 'object' && !Array.isArray(object)) delete object._id;
    return comparable(object);
  }
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, comparable(value[key])]));
  return value;
}

function matchesUpdate(existing, update) {
  return Object.entries(update).every(([key, value]) =>
    JSON.stringify(comparable(existing.get(key))) === JSON.stringify(comparable(value)),
  );
}

async function validateSourceReferences(content) {
  const collections = ['departments', 'testCategories', 'doctors', 'tests', 'services', 'gallery', 'testimonials', 'faqs', 'cmsPages', 'contactMessages', 'activityLogExamples', 'roles'];
  for (const collection of collections) if (!Array.isArray(content[collection])) throw new Error(`${collection} must be an array.`);
  const assertUnique = (items, key, collection) => {
    const identities = items.map(key);
    if (identities.some((identity) => !identity) || new Set(identities).size !== identities.length) throw new Error(`${collection} contains a missing or duplicate identity.`);
  };
  for (const collection of ['departments', 'testCategories', 'doctors', 'tests', 'services', 'cmsPages']) assertUnique(content[collection], (item) => item.slug, collection);
  assertUnique(content.gallery, (item) => `${item.category}:${item.title?.en}`, 'gallery');
  assertUnique(content.testimonials, (item) => item.name, 'testimonials');
  assertUnique(content.faqs, (item) => `${item.category}:${item.question?.en}`, 'faqs');
  assertUnique(content.roles, (item) => item.name, 'roles');

  const departmentSlugs = new Set(content.departments.map((item) => item.slug));
  const categorySlugs = new Set(content.testCategories.map((item) => item.slug));
  for (const item of content.testCategories) if (!departmentSlugs.has(item.departmentSlug)) throw new Error(`Test category ${item.slug} references unknown department ${item.departmentSlug}.`);
  for (const item of content.doctors) if (!departmentSlugs.has(item.departmentSlug)) throw new Error(`Doctor ${item.slug} references unknown department ${item.departmentSlug}.`);
  for (const item of content.tests) if (!categorySlugs.has(item.categorySlug)) throw new Error(`Test ${item.slug} references unknown category ${item.categorySlug}.`);
  const refs = [
    ['featuredDoctorSlugs', new Set(content.doctors.map((item) => item.slug))],
    ['featuredTestSlugs', new Set(content.tests.map((item) => item.slug))],
    ['serviceSlugs', new Set(content.services.map((item) => item.slug))],
    ['galleryTitles', new Set(content.gallery.map((item) => item.title.en))],
    ['testimonialNames', new Set(content.testimonials.map((item) => item.name))],
    ['faqQuestions', new Set(content.faqs.map((item) => item.question.en))],
  ];
  for (const [field, validKeys] of refs) for (const key of content.homepage?.[field] ?? []) {
    if (!validKeys.has(key)) throw new Error(`Homepage ${field} references unknown item: ${key}.`);
  }
  const heroSlides = content.homepage?.doctorHeroSlides ?? [];
  const heroSlideSlugs = heroSlides.map((slide) => slide.doctorSlug);
  if (new Set(heroSlideSlugs).size !== heroSlideSlugs.length) throw new Error('Homepage doctorHeroSlides contains a duplicate doctor.');
  for (const slug of heroSlideSlugs) {
    if (!content.doctors.some((doctor) => doctor.slug === slug)) throw new Error(`Homepage doctorHeroSlides references unknown doctor: ${slug}.`);
  }
  const packageSlugs = new Set();
  for (const item of content.homepage?.healthPackages ?? []) {
    if (!item.slug || packageSlugs.has(item.slug)) throw new Error(`Homepage health package has a missing or duplicate slug: ${item.slug || '(empty)'}.`);
    packageSlugs.add(item.slug);
    if (!Array.isArray(item.testSlugs) || !item.testSlugs.length) throw new Error(`Homepage health package ${item.slug} needs included tests.`);
    for (const slug of item.testSlugs) if (!content.tests.some((test) => test.slug === slug)) throw new Error(`Homepage health package ${item.slug} references unknown test ${slug}.`);
  }

  const checkedAssets = new Set();
  async function visit(value, path = 'source') {
    if (Array.isArray(value)) {
      for (const [index, item] of value.entries()) await visit(item, `${path}[${index}]`);
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (typeof value.url === 'string' && Object.hasOwn(value, 'publicId') && value.url) {
      if (value.url.startsWith('/')) {
        if (value.url.startsWith('//')) throw new Error(`${path} must use a same-origin image path.`);
        const file = resolve(frontendPublic, value.url.slice(1));
        if (!file.startsWith(`${frontendPublic}${sep}`)) throw new Error(`${path} image path escapes frontend/public.`);
        if (!checkedAssets.has(file)) {
          try { await access(file); } catch { throw new Error(`${path} image does not exist: ${value.url}`); }
          checkedAssets.add(file);
        }
      } else {
        let imageUrl;
        try { imageUrl = new URL(value.url); } catch { throw new Error(`${path} must use a local image or secure Cloudinary URL.`); }
        if (
          imageUrl.protocol !== 'https:' ||
          imageUrl.hostname !== 'res.cloudinary.com' ||
          typeof value.publicId !== 'string' ||
          !value.publicId.startsWith('primecare/')
        ) {
          throw new Error(`${path} must use a secure PrimeCare Cloudinary image URL.`);
        }
      }
    }
    for (const [key, child] of Object.entries(value)) await visit(child, `${path}.${key}`);
  }
  await visit(content);
  return checkedAssets.size;
}

function isDefaultSettings(settings) {
  const data = settings.toObject();
  const emptySocialLinks = ['facebook', 'instagram', 'youtube', 'linkedin', 'x']
    .every((key) => !data.socialLinks?.[key]);
  return data.centerName === 'PrimeCare Health Solutions' &&
    data.address?.en === 'Kazi Tower, 60, SSK Road, Feni, 3900, Bangladesh' &&
    data.address?.bn === 'কাজী টাওয়ার, ৬০, এসএসকে রোড, ফেনী, ৩৯০০, বাংলাদেশ' &&
    !data.phone && !data.whatsapp && !data.email &&
    data.openingHours?.length === 0 && emptySocialLinks &&
    !data.logo?.url && !data.favicon?.url &&
    data.defaultLanguage === 'en' && data.currency === 'BDT' &&
    data.mapLink === DEFAULT_MAP_LINK;
}

function isDefaultHomepage(homepage) {
  const data = homepage.toObject();
  return data.hero?.title?.en === 'PrimeCare Health Solutions' &&
    data.hero?.title?.bn === 'প্রাইমকেয়ার হেলথ সলিউশনস' &&
    data.hero?.subtitle?.en === 'Diagnostic care you can trust' &&
    data.hero?.subtitle?.bn === 'বিশ্বস্ত ডায়াগনস্টিক সেবা' &&
    data.hero?.description?.en === 'Accurate diagnostics and caring service in the heart of Feni.' &&
    data.hero?.description?.bn === 'ফেনীর প্রাণকেন্দ্রে নির্ভুল ডায়াগনস্টিক ও যত্নশীল সেবা।' &&
    data.hero?.ctaLabel?.en === 'Contact us' && data.hero?.ctaLabel?.bn === 'যোগাযোগ করুন' && data.hero?.ctaLink === '/contact' &&
    data.hero?.secondaryCtaLink === '/tests' &&
    !data.hero?.image?.url && data.status === 'published' &&
    JSON.stringify(data.sectionOrder || []) === JSON.stringify(DEFAULT_SECTION_ORDER) &&
    !data.featuredDoctors?.length && !data.featuredTests?.length && !data.services?.length &&
    !data.gallery?.length && !data.testimonials?.length && !data.faqs?.length &&
    !data.whyChooseUs?.length && !data.facilities?.length && !data.healthPackages?.length &&
    !data.navigation?.length &&
    !data.about?.overview?.en && !data.about?.mission?.en && !data.about?.vision?.en;
}

async function upsertBySlug({ Model, Service, validateCreate, validateUpdate, payload, counts, collection }) {
  const existing = await Model.findOne({ slug: payload.slug });
  if (existing) {
    const update = checked(validateUpdate, payload, `${collection} ${payload.slug}`);
    if (matchesUpdate(existing, update)) {
      add(counts, collection, 'reused');
      return existing;
    }
    if (existing.createdBy !== SOURCE_ACTOR.id) {
      add(counts, collection, 'skipped');
      return existing;
    }
    const item = await Service.update(String(existing._id), update, SOURCE_ACTOR);
    add(counts, collection, 'updated');
    return item;
  }
  const create = checked(validateCreate, payload, `${collection} ${payload.slug}`);
  const item = await Service.create(create, SOURCE_ACTOR);
  add(counts, collection, 'created');
  return item;
}

async function upsertByFilter({ Model, Service, filter, validateCreate, validateUpdate, payload, label, counts, collection }) {
  const existing = await Model.findOne(filter);
  if (existing) {
    const update = checked(validateUpdate, payload, `${collection} ${label}`);
    if (matchesUpdate(existing, update)) {
      add(counts, collection, 'reused');
      return existing;
    }
    if (existing.createdBy !== SOURCE_ACTOR.id) {
      add(counts, collection, 'skipped');
      return existing;
    }
    const item = await Service.update(String(existing._id), update, SOURCE_ACTOR);
    add(counts, collection, 'updated');
    return item;
  }
  const create = checked(validateCreate, payload, `${collection} ${label}`);
  const item = await Service.create(create, SOURCE_ACTOR);
  add(counts, collection, 'created');
  return item;
}

async function run() {
  const content = JSON.parse(await readFile(sourcePath, 'utf8'));
  const imageAssetCount = await validateSourceReferences(content);
  const { connectDatabase, disconnectDatabase } = await import('../Config/Database.js');
  const { Department } = await import('../Models/DepartmentModel.js');
  const { Doctor } = await import('../Models/DoctorModel.js');
  const { TestCategory } = await import('../Models/TestCategoryModel.js');
  const { Test } = await import('../Models/TestModel.js');
  const { Service: ServiceModel } = await import('../Models/ServiceModel.js');
  const { Gallery } = await import('../Models/GalleryModel.js');
  const { Testimonial } = await import('../Models/TestimonialModel.js');
  const { Faq } = await import('../Models/FaqModel.js');
  const { Page } = await import('../Models/PageModel.js');
  const { ContactMessage } = await import('../Models/ContactMessageModel.js');
  const { Homepage } = await import('../Models/HomepageModel.js');
  const { Setting } = await import('../Models/SettingModel.js');
  const { Role } = await import('../Models/RoleModel.js');
  const serviceModules = await Promise.all([
    import('../Service/DepartmentService.js'), import('../Service/DoctorService.js'),
    import('../Service/TestCategoryService.js'), import('../Service/TestService.js'),
    import('../Service/ServiceService.js'), import('../Service/GalleryService.js'),
    import('../Service/TestimonialService.js'), import('../Service/FaqService.js'),
    import('../Service/PageService.js'), import('../Service/ContactMessageService.js'),
    import('../Service/HomepageService.js'), import('../Service/SettingService.js'),
    import('../Service/RoleService.js'),
  ]);
  const [{ DepartmentService }, { DoctorService }, { TestCategoryService }, { TestService }, { ServiceService }, { GalleryService }, { TestimonialService }, { FaqService }, { PageService }, { ContactMessageService }, { HomepageService }, { SettingService }, { RoleService }] = serviceModules;
  const validators = await Promise.all([
    import('../Validation/DepartmentValidation.js'), import('../Validation/DoctorValidation.js'),
    import('../Validation/TestCategoryValidation.js'), import('../Validation/TestValidation.js'),
    import('../Validation/ServiceValidation.js'), import('../Validation/GalleryValidation.js'),
    import('../Validation/TestimonialValidation.js'), import('../Validation/FaqValidation.js'),
    import('../Validation/PageValidation.js'), import('../Validation/ContactMessageValidation.js'),
    import('../Validation/HomepageValidation.js'), import('../Validation/SettingValidation.js'),
    import('../Validation/RoleValidation.js'),
  ]);
  const [{ validateCreateDepartment, validateUpdateDepartment }, { validateCreateDoctor, validateUpdateDoctor }, { validateCreateTestCategory, validateUpdateTestCategory }, { validateCreateTest, validateUpdateTest }, { validateCreateService, validateUpdateService }, { validateCreateGallery, validateUpdateGallery }, { validateCreateTestimonial, validateUpdateTestimonial }, { validateCreateFaq, validateUpdateFaq }, { validateCreatePage, validateUpdatePage }, { validateCreateContactMessage }, { validateHomepageUpdate }, { validateSettingUpdate }, { validateCreateRole }] = validators;
  const counts = {};

  // Validate the complete source before connecting to a database or writing a record.
  for (const item of content.departments) checked(validateCreateDepartment, item, `department ${item.slug}`);
  for (const item of content.testCategories) checked(validateCreateTestCategory, { ...item, departmentId: PLACEHOLDER_ID }, `test category ${item.slug}`);
  for (const item of content.doctors) checked(validateCreateDoctor, { ...item, department: PLACEHOLDER_ID }, `doctor ${item.slug}`);
  for (const item of content.tests) checked(validateCreateTest, { ...item, category: PLACEHOLDER_ID }, `test ${item.slug}`);
  for (const item of content.services) checked(validateCreateService, item, `service ${item.slug}`);
  for (const item of content.gallery) checked(validateCreateGallery, item, `gallery ${item.title.en}`);
  for (const item of content.testimonials) checked(validateCreateTestimonial, item, `testimonial ${item.name}`);
  for (const item of content.faqs) checked(validateCreateFaq, item, `FAQ ${item.question.en}`);
  for (const item of content.cmsPages) checked(validateCreatePage, item, `CMS page ${item.slug}`);
  for (const item of content.roles) checked(validateCreateRole, item, `role ${item.name}`);
  checked(validateSettingUpdate, content.settings, 'settings');
  const homepageCheck = {
    ...content.homepage,
    featuredDoctors: content.homepage.featuredDoctorSlugs.map(() => PLACEHOLDER_ID),
    doctorHeroSlides: (content.homepage.doctorHeroSlides ?? []).map((slide, index) => ({
      ...slide,
      doctor: String(index + 1).padStart(24, '0'),
    })),
    featuredTests: content.homepage.featuredTestSlugs.map(() => PLACEHOLDER_ID),
    services: content.homepage.serviceSlugs.map(() => PLACEHOLDER_ID),
    gallery: content.homepage.galleryTitles.map(() => PLACEHOLDER_ID),
    testimonials: content.homepage.testimonialNames.map(() => PLACEHOLDER_ID),
    faqs: content.homepage.faqQuestions.map(() => PLACEHOLDER_ID),
    healthPackages: (content.homepage.healthPackages ?? []).map((item) => ({ ...item, tests: (item.testSlugs ?? []).map(() => PLACEHOLDER_ID) })),
  };
  homepageCheck.healthPackages.forEach((item) => { delete item.testSlugs; });
  for (const key of ['featuredDoctorSlugs', 'featuredTestSlugs', 'serviceSlugs', 'galleryTitles', 'testimonialNames', 'faqQuestions']) delete homepageCheck[key];
  checked(validateHomepageUpdate, homepageCheck, 'homepage');

  if (validateOnly) {
    console.log(`Content source validated: ${imageAssetCount} unique local image assets; collection identities, fields and references are valid.`);
    for (const collection of ['departments', 'testCategories', 'doctors', 'tests', 'services', 'gallery', 'testimonials', 'faqs', 'cmsPages', 'contactMessages', 'activityLogExamples', 'roles']) console.log(`${collection}: ${content[collection].length}`);
    return;
  }
  const target = atlasMigration ? assertAtlasMigrationEnvironment() : assertLocalDemoEnvironment();

  try {
    const connection = await connectDatabase();
    if (connection.name !== target.databaseName || (atlasMigration && connection.name !== 'primecare')) {
      throw new Error('Connected database name does not match the explicitly validated migration target.');
    }
    const departments = new Map();
    const categories = new Map();
    const doctors = new Map();
    const tests = new Map();
    const services = new Map();
    const gallery = new Map();
    const testimonials = new Map();
    const faqs = new Map();
    const pages = new Map();

    for (const payload of content.departments) departments.set(payload.slug, await upsertBySlug({ Model: Department, Service: DepartmentService, validateCreate: validateCreateDepartment, validateUpdate: validateUpdateDepartment, payload, counts, collection: 'departments' }));
    for (const source of content.testCategories) {
      const { departmentSlug, ...rest } = source;
      const payload = { ...rest, departmentId: String(departments.get(departmentSlug)?._id ?? '') };
      categories.set(source.slug, await upsertBySlug({ Model: TestCategory, Service: TestCategoryService, validateCreate: validateCreateTestCategory, validateUpdate: validateUpdateTestCategory, payload, counts, collection: 'testCategories' }));
    }
    for (const source of content.doctors) {
      const { departmentSlug, ...rest } = source;
      const payload = { ...rest, department: String(departments.get(departmentSlug)?._id ?? '') };
      doctors.set(source.slug, await upsertBySlug({ Model: Doctor, Service: DoctorService, validateCreate: validateCreateDoctor, validateUpdate: validateUpdateDoctor, payload, counts, collection: 'doctors' }));
    }
    for (const source of content.tests) {
      const { categorySlug, ...rest } = source;
      const payload = { ...rest, category: String(categories.get(categorySlug)?._id ?? '') };
      tests.set(source.slug, await upsertBySlug({ Model: Test, Service: TestService, validateCreate: validateCreateTest, validateUpdate: validateUpdateTest, payload, counts, collection: 'tests' }));
    }
    for (const payload of content.services) services.set(payload.slug, await upsertBySlug({ Model: ServiceModel, Service: ServiceService, validateCreate: validateCreateService, validateUpdate: validateUpdateService, payload, counts, collection: 'services' }));

    for (const payload of content.gallery) gallery.set(payload.title.en, await upsertByFilter({ Model: Gallery, Service: GalleryService, filter: { 'title.en': payload.title.en, category: payload.category }, validateCreate: validateCreateGallery, validateUpdate: validateUpdateGallery, payload, label: payload.title.en, counts, collection: 'gallery' }));
    for (const payload of content.testimonials) testimonials.set(payload.name, await upsertByFilter({ Model: Testimonial, Service: TestimonialService, filter: { name: payload.name }, validateCreate: validateCreateTestimonial, validateUpdate: validateUpdateTestimonial, payload, label: payload.name, counts, collection: 'testimonials' }));
    for (const payload of content.faqs) faqs.set(payload.question.en, await upsertByFilter({ Model: Faq, Service: FaqService, filter: { category: payload.category, 'question.en': payload.question.en }, validateCreate: validateCreateFaq, validateUpdate: validateUpdateFaq, payload, label: payload.question.en, counts, collection: 'faqs' }));
    for (const payload of content.cmsPages) pages.set(payload.slug, await upsertBySlug({ Model: Page, Service: PageService, validateCreate: validateCreatePage, validateUpdate: validateUpdatePage, payload, counts, collection: 'cmsPages' }));

    for (const payload of content.roles) {
      const existing = await Role.findOne({ name: payload.name });
      if (existing && existing.createdBy !== SOURCE_ACTOR.id) {
        const samePermissions = JSON.stringify([...existing.permissions].sort()) === JSON.stringify([...payload.permissions].sort());
        if (existing.label !== payload.label || !samePermissions) {
          add(counts, 'roles', 'skipped');
          continue;
        }
      }
      if (existing) { add(counts, 'roles', 'reused'); continue; }
      await RoleService.createRole(checked(validateCreateRole, payload, `role ${payload.name}`), SOURCE_ACTOR);
      add(counts, 'roles', 'created');
    }

    for (const payload of content.contactMessages) {
      const existing = await ContactMessage.findOne({ email: payload.email, subject: payload.subject });
      if (existing) {
        if (existing.name === payload.name && existing.message === payload.message) add(counts, 'contactMessages', 'reused');
        else add(counts, 'contactMessages', 'skipped');
        continue;
      }
      const created = await ContactMessageService.create(checked(validateCreateContactMessage, payload, `contact message ${payload.subject}`), new Date(payload.createdAt));
      if (payload.status === 'read') await ContactMessageService.markRead(String(created._id));
      if (payload.status === 'resolved') await ContactMessageService.markResolved(String(created._id));
      if (payload.status === 'archived') await ContactMessageService.archive(String(created._id));
      add(counts, 'contactMessages', 'created');
    }

    const settingExisted = Boolean(await Setting.exists({ key: 'settings' }));
    const setting = await SettingService.getOrCreate();
    const settingsPayload = checked(validateSettingUpdate, content.settings, 'settings');
    if (setting.updatedBy && setting.updatedBy !== SOURCE_ACTOR.id) {
      // Contact details and opening hours are owner-managed configuration.
      add(counts, 'settings', 'skipped');
    } else if (setting.updatedBy !== SOURCE_ACTOR.id && !isDefaultSettings(setting)) {
      add(counts, 'settings', 'skipped');
    } else if (matchesUpdate(setting, settingsPayload)) add(counts, 'settings', 'reused');
    else {
      await SettingService.update(settingsPayload, SOURCE_ACTOR);
      add(counts, 'settings', settingExisted ? 'updated' : 'created');
    }

    const homepageExisted = Boolean(await Homepage.exists({ key: 'homepage' }));
    const homepage = await HomepageService.getOrCreate();
    const referenceIds = (keys, index) => keys.map((key) => {
      const item = index.get(key);
      if (!item) throw new Error(`Homepage relationship could not be resolved: ${key}`);
      return String(item._id);
    });
    const homepagePayload = {
      ...content.homepage,
      featuredDoctors: referenceIds(content.homepage.featuredDoctorSlugs, doctors),
      doctorHeroSlides: (content.homepage.doctorHeroSlides ?? []).map((slide) => ({
        doctor: String(doctors.get(slide.doctorSlug)?._id ?? ''),
        description: slide.description ?? { en: '', bn: '' },
        enabled: slide.enabled ?? true,
        displayOrder: slide.displayOrder ?? 0,
      })),
      featuredTests: referenceIds(content.homepage.featuredTestSlugs, tests),
      services: referenceIds(content.homepage.serviceSlugs, services),
      gallery: referenceIds(content.homepage.galleryTitles, gallery),
      testimonials: referenceIds(content.homepage.testimonialNames, testimonials),
      faqs: referenceIds(content.homepage.faqQuestions, faqs),
      healthPackages: (content.homepage.healthPackages ?? []).map((item) => ({ ...item, tests: referenceIds(item.testSlugs, tests) })),
    };
    homepagePayload.healthPackages.forEach((item) => { delete item.testSlugs; });
    for (const key of ['featuredDoctorSlugs', 'featuredTestSlugs', 'serviceSlugs', 'galleryTitles', 'testimonialNames', 'faqQuestions']) delete homepagePayload[key];
    const checkedHomepage = checked(validateHomepageUpdate, homepagePayload, 'homepage');
    if ((homepage.updatedBy && homepage.updatedBy !== SOURCE_ACTOR.id) || (homepage.updatedBy !== SOURCE_ACTOR.id && !isDefaultHomepage(homepage))) add(counts, 'homepage', 'skipped');
    else if (matchesUpdate(homepage, checkedHomepage)) add(counts, 'homepage', 'reused');
    else {
      await HomepageService.update(checkedHomepage, SOURCE_ACTOR);
      add(counts, 'homepage', homepageExisted ? 'updated' : 'created');
    }

    console.log(`Content source applied to ${atlasMigration ? 'Atlas' : 'local'} database "${target.databaseName}"${atlasMigration ? ` on ${target.host}` : ''}.`);
    for (const [collection, totals] of Object.entries(counts)) console.log(`${collection}: ${JSON.stringify(totals)}`);
    console.log('Better Auth accounts and credentials were not changed.');
  } finally {
    await disconnectDatabase().catch(() => {});
  }
}

try {
  await run();
} catch (error) {
  const message = atlasMigration
    ? 'Atlas content import stopped safely. Connection and database error details were suppressed.'
    : `Content import stopped safely: ${error?.message || 'Unexpected error.'}`;
  console.error(message);
  process.exitCode = 1;
}
