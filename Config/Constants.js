// Shared constants used by models, validation and services.
export const DATABASE_NAME = 'primecare';

export const CONTENT_STATUSES = ['published', 'draft', 'archived'];
export const ACTIVE_STATUSES = ['active', 'inactive'];
export const MESSAGE_STATUSES = ['new', 'read', 'resolved', 'archived'];

export const PAGE_TYPES = [
  'about',
  'contact',
  'patient-guide',
  'privacy-policy',
  'terms',
  'custom',
];

export const WEEK_DAYS = [
  'saturday',
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
];

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const BODY_SIZE_LIMITS = {
  json: '1mb',
  urlencoded: '1mb',
};

export const IMAGE_UPLOAD_LIMIT_BYTES = 5 * 1024 * 1024;

export const UPLOAD_FOLDERS = [
  'doctors',
  'departments',
  'tests',
  'test-categories',
  'services',
  'gallery',
  'testimonials',
  'packages',
  'homepage',
  'pages',
  'settings',
];

export const HOME_SECTION_KEYS = [
  'hero',
  'featuredDoctors',
  'featuredTests',
  'departments',
  'services',
  'healthPackages',
  'about',
  'whyChooseUs',
  'facilities',
  'gallery',
  'testimonials',
  'faq',
];
