// Protected admin API routes. requireAuth runs once in Routes/api.js; each
// route then checks the specific permission it needs.
import express from 'express';
import { validate, validateRoleNameParam } from '../Common/Validate.js';
import { ActivityLogController } from '../Controller/ActivityLogController.js';
import { AuthController } from '../Controller/AuthController.js';
import { ContactMessageController } from '../Controller/ContactMessageController.js';
import { DashboardController } from '../Controller/DashboardController.js';
import { DepartmentController } from '../Controller/DepartmentController.js';
import { DoctorController } from '../Controller/DoctorController.js';
import { FaqController } from '../Controller/FaqController.js';
import { GalleryController } from '../Controller/GalleryController.js';
import { HomepageController } from '../Controller/HomepageController.js';
import { PageController } from '../Controller/PageController.js';
import { RoleController } from '../Controller/RoleController.js';
import { ServiceController } from '../Controller/ServiceController.js';
import { SettingController } from '../Controller/SettingController.js';
import { TestCategoryController } from '../Controller/TestCategoryController.js';
import { TestController } from '../Controller/TestController.js';
import { TestimonialController } from '../Controller/TestimonialController.js';
import { TranslationController } from '../Controller/TranslationController.js';
import { UploadController } from '../Controller/UploadController.js';
import { UserController } from '../Controller/UserController.js';
import { asyncHandler } from '../Middleware/AsyncHandler.js';
import { requirePermission } from '../Middleware/RequirePermission.js';
import { imageUpload } from '../Middleware/Upload.js';
import {
  validateActivityLogIdParam,
  validateActivityLogListQuery,
} from '../Validation/ActivityLogValidation.js';
import {
  validateContactMessageIdParam,
  validateContactMessageListQuery,
  validateContactMessageNotes,
} from '../Validation/ContactMessageValidation.js';
import {
  validateCreateDepartment,
  validateDepartmentIdParam,
  validateDepartmentListQuery,
  validateDepartmentStatus,
  validateReorderDepartments,
  validateUpdateDepartment,
} from '../Validation/DepartmentValidation.js';
import {
  validateCreateDoctor,
  validateDoctorIdParam,
  validateDoctorListQuery,
  validateDoctorStatus,
  validateFeaturedBody,
  validateUpdateDoctor,
} from '../Validation/DoctorValidation.js';
import {
  validateCreateFaq,
  validateFaqIdParam,
  validateFaqListQuery,
  validateFaqStatus,
  validateUpdateFaq,
} from '../Validation/FaqValidation.js';
import {
  validateCreateGallery,
  validateGalleryIdParam,
  validateGalleryListQuery,
  validateUpdateGallery,
} from '../Validation/GalleryValidation.js';
import { validateHomepageUpdate } from '../Validation/HomepageValidation.js';
import {
  validateCreatePage,
  validatePageIdParam,
  validatePageListQuery,
  validatePageStatus,
  validateUpdatePage,
} from '../Validation/PageValidation.js';
import {
  validateCreateRole,
  validateRolePermissions,
  validateUpdateRole,
} from '../Validation/RoleValidation.js';
import {
  validateCreateService,
  validateServiceFeatured,
  validateServiceIdParam,
  validateServiceListQuery,
  validateServiceStatus,
  validateUpdateService,
} from '../Validation/ServiceValidation.js';
import { validateSettingUpdate } from '../Validation/SettingValidation.js';
import {
  validateCreateTestCategory,
  validateTestCategoryIdParam,
  validateTestCategoryListQuery,
  validateTestCategoryStatus,
  validateReorderTestCategories,
  validateUpdateTestCategory,
} from '../Validation/TestCategoryValidation.js';
import {
  validateCreateTestimonial,
  validateTestimonialIdParam,
  validateTestimonialListQuery,
  validateTestimonialVisibility,
  validateUpdateTestimonial,
  validateTestimonialModeration,
  validateTestimonialNotes,
} from '../Validation/TestimonialValidation.js';
import {
  validateCreateTest,
  validateTestFeatured,
  validateTestIdParam,
  validateTestListQuery,
  validateTestReviewStatus,
  validateTestStatus,
  validateReorderTests,
  validateUpdateTest,
} from '../Validation/TestValidation.js';
import { validateDeleteImageBody, validateUploadBody } from '../Validation/UploadValidation.js';
import { validateTranslationUpdate } from '../Validation/TranslationValidation.js';
import {
  validateCreateUser,
  validateSetUserRole,
  validateSuspendUser,
  validateUpdateUser,
  validateUserIdParam,
  validateUserListQuery,
} from '../Validation/UserValidation.js';

export const adminRouter = express.Router();

adminRouter.get('/me', asyncHandler(AuthController.me));
adminRouter.post('/logout', asyncHandler(AuthController.logout));
adminRouter.get(
  '/translations',
  requirePermission('translations.view'),
  asyncHandler(TranslationController.getAdmin),
);
adminRouter.put(
  '/translations',
  requirePermission('translations.update'),
  validate({ body: validateTranslationUpdate }),
  asyncHandler(TranslationController.update),
);
adminRouter.get(
  '/dashboard',
  requirePermission('dashboard.view'),
  asyncHandler(DashboardController.overview),
);

// ---------------------------------------------------------------------------
// Doctors
// ---------------------------------------------------------------------------
adminRouter.get(
  '/doctors',
  requirePermission('doctors.view'),
  validate({ query: (query) => validateDoctorListQuery(query, null) }),
  asyncHandler(DoctorController.listAdmin),
);
adminRouter.post(
  '/doctors',
  requirePermission('doctors.create'),
  validate({ body: validateCreateDoctor }),
  asyncHandler(DoctorController.create),
);
adminRouter.get(
  '/doctors/:id',
  requirePermission('doctors.view'),
  validate({ params: validateDoctorIdParam }),
  asyncHandler(DoctorController.getAdmin),
);
adminRouter.patch(
  '/doctors/:id',
  requirePermission('doctors.update'),
  validate({ params: validateDoctorIdParam, body: validateUpdateDoctor }),
  asyncHandler(DoctorController.update),
);
adminRouter.delete(
  '/doctors/:id',
  requirePermission('doctors.delete'),
  validate({ params: validateDoctorIdParam }),
  asyncHandler(DoctorController.delete),
);
adminRouter.patch(
  '/doctors/:id/status',
  requirePermission('doctors.publish'),
  validate({ params: validateDoctorIdParam, body: validateDoctorStatus }),
  asyncHandler(DoctorController.setStatus),
);
adminRouter.patch(
  '/doctors/:id/featured',
  requirePermission('doctors.update'),
  validate({ params: validateDoctorIdParam, body: validateFeaturedBody }),
  asyncHandler(DoctorController.setFeatured),
);

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------
adminRouter.get(
  '/departments',
  requirePermission('departments.view'),
  validate({ query: (query) => validateDepartmentListQuery(query, null) }),
  asyncHandler(DepartmentController.listAdmin),
);
adminRouter.post(
  '/departments',
  requirePermission('departments.create'),
  validate({ body: validateCreateDepartment }),
  asyncHandler(DepartmentController.create),
);
adminRouter.patch('/departments/reorder', requirePermission('departments.update'), validate({ body: validateReorderDepartments }), asyncHandler(DepartmentController.reorder));
adminRouter.get(
  '/departments/:id',
  requirePermission('departments.view'),
  validate({ params: validateDepartmentIdParam }),
  asyncHandler(DepartmentController.getAdmin),
);
adminRouter.patch(
  '/departments/:id',
  requirePermission('departments.update'),
  validate({ params: validateDepartmentIdParam, body: validateUpdateDepartment }),
  asyncHandler(DepartmentController.update),
);
adminRouter.delete(
  '/departments/:id',
  requirePermission('departments.delete'),
  validate({ params: validateDepartmentIdParam }),
  asyncHandler(DepartmentController.delete),
);
adminRouter.patch(
  '/departments/:id/status',
  requirePermission('departments.update'),
  validate({ params: validateDepartmentIdParam, body: validateDepartmentStatus }),
  asyncHandler(DepartmentController.setStatus),
);

// ---------------------------------------------------------------------------
// Test categories
// ---------------------------------------------------------------------------
adminRouter.get(
  '/test-categories',
  requirePermission('testCategories.view'),
  validate({ query: (query) => validateTestCategoryListQuery(query, null) }),
  asyncHandler(TestCategoryController.listAdmin),
);
adminRouter.post(
  '/test-categories',
  requirePermission('testCategories.create'),
  validate({ body: validateCreateTestCategory }),
  asyncHandler(TestCategoryController.create),
);
adminRouter.patch('/test-categories/reorder', requirePermission('testCategories.update'), validate({ body: validateReorderTestCategories }), asyncHandler(TestCategoryController.reorder));
adminRouter.get(
  '/test-categories/:id',
  requirePermission('testCategories.view'),
  validate({ params: validateTestCategoryIdParam }),
  asyncHandler(TestCategoryController.getAdmin),
);
adminRouter.patch(
  '/test-categories/:id',
  requirePermission('testCategories.update'),
  validate({ params: validateTestCategoryIdParam, body: validateUpdateTestCategory }),
  asyncHandler(TestCategoryController.update),
);
adminRouter.delete(
  '/test-categories/:id',
  requirePermission('testCategories.delete'),
  validate({ params: validateTestCategoryIdParam }),
  asyncHandler(TestCategoryController.delete),
);
adminRouter.patch(
  '/test-categories/:id/status',
  requirePermission('testCategories.update'),
  validate({ params: validateTestCategoryIdParam, body: validateTestCategoryStatus }),
  asyncHandler(TestCategoryController.setStatus),
);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
adminRouter.get(
  '/tests',
  requirePermission('tests.view'),
  validate({ query: (query) => validateTestListQuery(query, null) }),
  asyncHandler(TestController.listAdmin),
);
adminRouter.get(
  '/tests/quality-summary',
  requirePermission('tests.view'),
  asyncHandler(TestController.qualitySummary),
);
adminRouter.post(
  '/tests',
  requirePermission('tests.create'),
  validate({ body: validateCreateTest }),
  asyncHandler(TestController.create),
);
adminRouter.patch('/tests/reorder', requirePermission('tests.update'), validate({ body: validateReorderTests }), asyncHandler(TestController.reorder));
adminRouter.patch(
  '/tests/:id/review',
  requirePermission('tests.update'),
  validate({ params: validateTestIdParam, body: validateTestReviewStatus }),
  asyncHandler(TestController.setReviewStatus),
);
adminRouter.get(
  '/tests/:id',
  requirePermission('tests.view'),
  validate({ params: validateTestIdParam }),
  asyncHandler(TestController.getAdmin),
);
adminRouter.patch(
  '/tests/:id',
  requirePermission('tests.update'),
  validate({ params: validateTestIdParam, body: validateUpdateTest }),
  asyncHandler(TestController.update),
);
adminRouter.delete(
  '/tests/:id',
  requirePermission('tests.delete'),
  validate({ params: validateTestIdParam }),
  asyncHandler(TestController.delete),
);
adminRouter.patch(
  '/tests/:id/status',
  requirePermission('tests.publish'),
  validate({ params: validateTestIdParam, body: validateTestStatus }),
  asyncHandler(TestController.setStatus),
);
adminRouter.patch(
  '/tests/:id/featured',
  requirePermission('tests.update'),
  validate({ params: validateTestIdParam, body: validateTestFeatured }),
  asyncHandler(TestController.setFeatured),
);

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------
adminRouter.get(
  '/services',
  requirePermission('services.view'),
  validate({ query: (query) => validateServiceListQuery(query, null) }),
  asyncHandler(ServiceController.listAdmin),
);
adminRouter.post(
  '/services',
  requirePermission('services.create'),
  validate({ body: validateCreateService }),
  asyncHandler(ServiceController.create),
);
adminRouter.get(
  '/services/:id',
  requirePermission('services.view'),
  validate({ params: validateServiceIdParam }),
  asyncHandler(ServiceController.getAdmin),
);
adminRouter.patch(
  '/services/:id',
  requirePermission('services.update'),
  validate({ params: validateServiceIdParam, body: validateUpdateService }),
  asyncHandler(ServiceController.update),
);
adminRouter.delete(
  '/services/:id',
  requirePermission('services.delete'),
  validate({ params: validateServiceIdParam }),
  asyncHandler(ServiceController.delete),
);
adminRouter.patch(
  '/services/:id/status',
  requirePermission('services.publish'),
  validate({ params: validateServiceIdParam, body: validateServiceStatus }),
  asyncHandler(ServiceController.setStatus),
);
adminRouter.patch(
  '/services/:id/featured',
  requirePermission('services.update'),
  validate({ params: validateServiceIdParam, body: validateServiceFeatured }),
  asyncHandler(ServiceController.setFeatured),
);

// ---------------------------------------------------------------------------
// CMS pages
// ---------------------------------------------------------------------------
adminRouter.get(
  '/pages',
  requirePermission('pages.view'),
  validate({ query: validatePageListQuery }),
  asyncHandler(PageController.listAdmin),
);
adminRouter.post(
  '/pages',
  requirePermission('pages.create'),
  validate({ body: validateCreatePage }),
  asyncHandler(PageController.create),
);
adminRouter.get(
  '/pages/:id',
  requirePermission('pages.view'),
  validate({ params: validatePageIdParam }),
  asyncHandler(PageController.getAdmin),
);
adminRouter.patch(
  '/pages/:id',
  requirePermission('pages.update'),
  validate({ params: validatePageIdParam, body: validateUpdatePage }),
  asyncHandler(PageController.update),
);
adminRouter.delete(
  '/pages/:id',
  requirePermission('pages.delete'),
  validate({ params: validatePageIdParam }),
  asyncHandler(PageController.delete),
);
adminRouter.patch(
  '/pages/:id/status',
  requirePermission('pages.publish'),
  validate({ params: validatePageIdParam, body: validatePageStatus }),
  asyncHandler(PageController.setStatus),
);

// ---------------------------------------------------------------------------
// Homepage
// ---------------------------------------------------------------------------
adminRouter.get(
  '/homepage',
  requirePermission('homepage.view'),
  asyncHandler(HomepageController.getAdmin),
);
adminRouter.patch(
  '/homepage',
  requirePermission('homepage.update'),
  validate({ body: validateHomepageUpdate }),
  asyncHandler(HomepageController.update),
);

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------
adminRouter.get(
  '/gallery',
  requirePermission('gallery.view'),
  validate({ query: (query) => validateGalleryListQuery(query, null) }),
  asyncHandler(GalleryController.listAdmin),
);
adminRouter.post(
  '/gallery',
  requirePermission('gallery.create'),
  validate({ body: validateCreateGallery }),
  asyncHandler(GalleryController.create),
);
adminRouter.get(
  '/gallery/:id',
  requirePermission('gallery.view'),
  validate({ params: validateGalleryIdParam }),
  asyncHandler(GalleryController.getAdmin),
);
adminRouter.patch(
  '/gallery/:id',
  requirePermission('gallery.update'),
  validate({ params: validateGalleryIdParam, body: validateUpdateGallery }),
  asyncHandler(GalleryController.update),
);
adminRouter.delete(
  '/gallery/:id',
  requirePermission('gallery.delete'),
  validate({ params: validateGalleryIdParam }),
  asyncHandler(GalleryController.delete),
);

// ---------------------------------------------------------------------------
// Contact messages
// ---------------------------------------------------------------------------
adminRouter.get(
  '/contact-messages',
  requirePermission('contactMessages.view'),
  validate({ query: validateContactMessageListQuery }),
  asyncHandler(ContactMessageController.list),
);
adminRouter.get(
  '/contact-messages/:id',
  requirePermission('contactMessages.view'),
  validate({ params: validateContactMessageIdParam }),
  asyncHandler(ContactMessageController.get),
);
adminRouter.patch(
  '/contact-messages/:id/notes',
  requirePermission('contactMessages.update'),
  validate({ params: validateContactMessageIdParam, body: validateContactMessageNotes }),
  asyncHandler(ContactMessageController.updateNotes),
);
adminRouter.patch(
  '/contact-messages/:id/read',
  requirePermission('contactMessages.update'),
  validate({ params: validateContactMessageIdParam }),
  asyncHandler(ContactMessageController.markRead),
);
adminRouter.patch(
  '/contact-messages/:id/resolve',
  requirePermission('contactMessages.update'),
  validate({ params: validateContactMessageIdParam }),
  asyncHandler(ContactMessageController.markResolved),
);
adminRouter.patch(
  '/contact-messages/:id/archive',
  requirePermission('contactMessages.update'),
  validate({ params: validateContactMessageIdParam }),
  asyncHandler(ContactMessageController.archive),
);
adminRouter.delete(
  '/contact-messages/:id',
  requirePermission('contactMessages.delete'),
  validate({ params: validateContactMessageIdParam }),
  asyncHandler(ContactMessageController.delete),
);

// ---------------------------------------------------------------------------
// FAQs
// ---------------------------------------------------------------------------
adminRouter.get(
  '/faqs',
  requirePermission('faqs.view'),
  validate({ query: (query) => validateFaqListQuery(query, null) }),
  asyncHandler(FaqController.listAdmin),
);
adminRouter.post(
  '/faqs',
  requirePermission('faqs.create'),
  validate({ body: validateCreateFaq }),
  asyncHandler(FaqController.create),
);
adminRouter.get(
  '/faqs/:id',
  requirePermission('faqs.view'),
  validate({ params: validateFaqIdParam }),
  asyncHandler(FaqController.getAdmin),
);
adminRouter.patch(
  '/faqs/:id',
  requirePermission('faqs.update'),
  validate({ params: validateFaqIdParam, body: validateUpdateFaq }),
  asyncHandler(FaqController.update),
);
adminRouter.delete(
  '/faqs/:id',
  requirePermission('faqs.delete'),
  validate({ params: validateFaqIdParam }),
  asyncHandler(FaqController.delete),
);
adminRouter.patch(
  '/faqs/:id/status',
  requirePermission('faqs.publish'),
  validate({ params: validateFaqIdParam, body: validateFaqStatus }),
  asyncHandler(FaqController.setStatus),
);

// ---------------------------------------------------------------------------
// Testimonials
// ---------------------------------------------------------------------------
adminRouter.get(
  '/testimonials/stats',
  requirePermission('testimonials.view'),
  asyncHandler(TestimonialController.stats),
);
adminRouter.get(
  '/testimonials',
  requirePermission('testimonials.view'),
  validate({ query: (query) => validateTestimonialListQuery(query, null) }),
  asyncHandler(TestimonialController.listAdmin),
);
adminRouter.post(
  '/testimonials',
  requirePermission('testimonials.create'),
  validate({ body: validateCreateTestimonial }),
  asyncHandler(TestimonialController.create),
);
adminRouter.get(
  '/testimonials/:id',
  requirePermission('testimonials.view'),
  validate({ params: validateTestimonialIdParam }),
  asyncHandler(TestimonialController.getAdmin),
);
adminRouter.patch(
  '/testimonials/:id',
  requirePermission('testimonials.update'),
  validate({ params: validateTestimonialIdParam, body: validateUpdateTestimonial }),
  asyncHandler(TestimonialController.update),
);
adminRouter.delete(
  '/testimonials/:id',
  requirePermission('testimonials.delete'),
  validate({ params: validateTestimonialIdParam }),
  asyncHandler(TestimonialController.delete),
);
adminRouter.patch(
  '/testimonials/:id/visibility',
  requirePermission('testimonials.update'),
  validate({ params: validateTestimonialIdParam, body: validateTestimonialVisibility }),
  asyncHandler(TestimonialController.setVisibility),
);
adminRouter.patch(
  '/testimonials/:id/moderation',
  requirePermission('testimonials.update'),
  validate({ params: validateTestimonialIdParam, body: validateTestimonialModeration }),
  asyncHandler(TestimonialController.moderate),
);
adminRouter.patch(
  '/testimonials/:id/notes',
  requirePermission('testimonials.update'),
  validate({ params: validateTestimonialIdParam, body: validateTestimonialNotes }),
  asyncHandler(TestimonialController.saveNotes),
);

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
adminRouter.get(
  '/settings',
  requirePermission('settings.view'),
  asyncHandler(SettingController.getAdmin),
);
adminRouter.patch(
  '/settings',
  requirePermission('settings.update'),
  validate({ body: validateSettingUpdate }),
  asyncHandler(SettingController.update),
);

// ---------------------------------------------------------------------------
// Users and roles
// ---------------------------------------------------------------------------
adminRouter.get(
  '/users',
  requirePermission('users.view'),
  validate({ query: validateUserListQuery }),
  asyncHandler(UserController.list),
);
adminRouter.post(
  '/users',
  requirePermission('users.create'),
  validate({ body: validateCreateUser }),
  asyncHandler(UserController.create),
);
adminRouter.get(
  '/users/:id',
  requirePermission('users.view'),
  validate({ params: validateUserIdParam }),
  asyncHandler(UserController.get),
);
adminRouter.patch(
  '/users/:id',
  requirePermission('users.update'),
  validate({ params: validateUserIdParam, body: validateUpdateUser }),
  asyncHandler(UserController.update),
);
adminRouter.patch(
  '/users/:id/role',
  requirePermission('users.update'),
  validate({ params: validateUserIdParam, body: validateSetUserRole }),
  asyncHandler(UserController.setRole),
);
adminRouter.patch(
  '/users/:id/suspend',
  requirePermission('users.suspend'),
  validate({ params: validateUserIdParam, body: validateSuspendUser }),
  asyncHandler(UserController.suspend),
);
adminRouter.patch(
  '/users/:id/activate',
  requirePermission('users.suspend'),
  validate({ params: validateUserIdParam }),
  asyncHandler(UserController.activate),
);

adminRouter.get('/roles', requirePermission('roles.view'), asyncHandler(RoleController.list));
adminRouter.post(
  '/roles',
  requirePermission('roles.create'),
  validate({ body: validateCreateRole }),
  asyncHandler(RoleController.create),
);
adminRouter.patch(
  '/roles/:name',
  requirePermission('roles.update'),
  validate({ params: validateRoleNameParam, body: validateUpdateRole }),
  asyncHandler(RoleController.update),
);
adminRouter.put(
  '/roles/:name/permissions',
  requirePermission('roles.update'),
  validate({ params: validateRoleNameParam, body: validateRolePermissions }),
  asyncHandler(RoleController.updatePermissions),
);
adminRouter.delete(
  '/roles/:name',
  requirePermission('roles.delete'),
  validate({ params: validateRoleNameParam }),
  asyncHandler(RoleController.delete),
);

// ---------------------------------------------------------------------------
// Activity logs, uploads
// ---------------------------------------------------------------------------
adminRouter.get(
  '/activity-logs',
  requirePermission('activityLogs.view'),
  validate({ query: validateActivityLogListQuery }),
  asyncHandler(ActivityLogController.list),
);
adminRouter.get(
  '/activity-logs/:id',
  requirePermission('activityLogs.view'),
  validate({ params: validateActivityLogIdParam }),
  asyncHandler(ActivityLogController.get),
);

adminRouter.post(
  '/uploads/image',
  requirePermission('uploads.create'),
  imageUpload.single('image'),
  validate({ body: validateUploadBody }),
  asyncHandler(UploadController.upload),
);
adminRouter.delete(
  '/uploads/image',
  requirePermission('uploads.delete'),
  validate({ body: validateDeleteImageBody }),
  asyncHandler(UploadController.delete),
);
