// Public, unauthenticated API routes. Only published/active content is exposed.
import express from 'express';
import { asyncHandler } from '../Middleware/AsyncHandler.js';
import { validate } from '../Common/Validate.js';
import { publicWriteLimiter, testimonialSubmissionLimiter } from '../Middleware/RateLimit.js';
import { DoctorController } from '../Controller/DoctorController.js';
import { DepartmentController } from '../Controller/DepartmentController.js';
import { TestCategoryController } from '../Controller/TestCategoryController.js';
import { TestController } from '../Controller/TestController.js';
import { ServiceController } from '../Controller/ServiceController.js';
import { PageController } from '../Controller/PageController.js';
import { HomepageController } from '../Controller/HomepageController.js';
import { GalleryController } from '../Controller/GalleryController.js';
import { ContactMessageController } from '../Controller/ContactMessageController.js';
import { FaqController } from '../Controller/FaqController.js';
import { TestimonialController } from '../Controller/TestimonialController.js';
import { SettingController } from '../Controller/SettingController.js';
import { TranslationController } from '../Controller/TranslationController.js';
import {
  validateDoctorListQuery,
  validateDoctorSlugParam,
} from '../Validation/DoctorValidation.js';
import {
  validateDepartmentListQuery,
  validateDepartmentSlugParam,
} from '../Validation/DepartmentValidation.js';
import {
  validateTestCategoryListQuery,
  validateTestCategorySlugParam,
} from '../Validation/TestCategoryValidation.js';
import {
  validateTestListQuery,
  validateTestSlugParam,
} from '../Validation/TestValidation.js';
import {
  validateServiceListQuery,
  validateServiceSlugParam,
} from '../Validation/ServiceValidation.js';
import {
  validatePageListQuery,
  validatePageSlugParam,
} from '../Validation/PageValidation.js';
import {
  validateGalleryListQuery,
} from '../Validation/GalleryValidation.js';
import {
  validateCreateContactMessage,
} from '../Validation/ContactMessageValidation.js';
import {
  validateFaqListQuery,
} from '../Validation/FaqValidation.js';
import {
  validatePublicTestimonial,
  validateTestimonialListQuery,
} from '../Validation/TestimonialValidation.js';
import { validateTranslationLocaleParam } from '../Validation/TranslationValidation.js';

export const publicRouter = express.Router();

publicRouter.get(
  '/translations/:locale',
  validate({ params: validateTranslationLocaleParam }),
  asyncHandler(TranslationController.getPublic),
);

publicRouter.get(
  '/doctors',
  validate({ query: (query) => validateDoctorListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(DoctorController.listPublic),
);
publicRouter.get(
  '/doctors/:slug',
  validate({ params: validateDoctorSlugParam }),
  asyncHandler(DoctorController.getPublic),
);

publicRouter.get(
  '/departments',
  validate({ query: (query) => validateDepartmentListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(DepartmentController.listPublic),
);
publicRouter.get(
  '/departments/:slug',
  validate({ params: validateDepartmentSlugParam }),
  asyncHandler(DepartmentController.getPublic),
);

publicRouter.get(
  '/test-categories',
  validate({ query: (query) => validateTestCategoryListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(TestCategoryController.listPublic),
);
publicRouter.get(
  '/test-categories/:slug',
  validate({ params: validateTestCategorySlugParam }),
  asyncHandler(TestCategoryController.getPublic),
);

publicRouter.get(
  '/tests',
  validate({ query: (query) => validateTestListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(TestController.listPublic),
);
publicRouter.get(
  '/tests/:slug',
  validate({ params: validateTestSlugParam }),
  asyncHandler(TestController.getPublic),
);

publicRouter.get(
  '/services',
  validate({ query: (query) => validateServiceListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(ServiceController.listPublic),
);
publicRouter.get(
  '/services/:slug',
  validate({ params: validateServiceSlugParam }),
  asyncHandler(ServiceController.getPublic),
);

publicRouter.get(
  '/pages',
  validate({ query: (query) => validatePageListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(PageController.listPublic),
);
publicRouter.get(
  '/pages/:slug',
  validate({ params: validatePageSlugParam }),
  asyncHandler(PageController.getPublic),
);

publicRouter.get('/homepage', asyncHandler(HomepageController.getPublic));

publicRouter.get(
  '/gallery',
  validate({ query: (query) => validateGalleryListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(GalleryController.listPublic),
);

publicRouter.get(
  '/faqs',
  validate({ query: (query) => validateFaqListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(FaqController.listPublic),
);

publicRouter.get(
  '/testimonials',
  validate({ query: (query) => validateTestimonialListQuery(query, null, { publicOnly: true }) }),
  asyncHandler(TestimonialController.listPublic),
);

publicRouter.post(
  '/testimonials',
  testimonialSubmissionLimiter,
  validate({ body: validatePublicTestimonial }),
  asyncHandler(TestimonialController.submitPublic),
);

publicRouter.get('/settings/public', asyncHandler(SettingController.getPublic));

publicRouter.post(
  '/contact-messages',
  publicWriteLimiter,
  validate({ body: validateCreateContactMessage }),
  asyncHandler(ContactMessageController.createPublic),
);
