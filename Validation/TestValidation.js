import {
  arrayField,
  booleanField,
  enumField,
  imageField,
  localizedField,
  numberField,
  objectIdField,
  seoField,
  slugField,
  stringArrayField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { CONTENT_STATUSES } from '../Config/Constants.js';
import {
  catalogPagination,
  queryBoolean,
  queryEnum,
  queryNumber,
  queryObjectId,
  querySort,
  queryText,
} from './QueryValidation.js';

function nullableNumber(field, options = {}) {
  return (value) => {
    if (value === null) return { value: null };
    return numberField(field, options)(value);
  };
}

const testRules = {
  name: localizedField('name', { required: true, max: 200 }),
  slug: slugField('slug'),
  code: stringField('code', { max: 50 }),
  category: objectIdField('category'),
  departmentId: objectIdField('departmentId'),
  categoryIds: (value) => {
    const result = arrayField('categoryIds', (id) => objectIdField('categoryId', { required: true })(id), { maxItems: 50 })(value);
    if (result.error || !result.value) return result;
    if (new Set(result.value).size !== result.value.length) return { error: 'categoryIds must not contain duplicates.' };
    return result;
  },
  testCode: stringField('testCode', { max: 50 }),
  shortDescription: localizedField('shortDescription', { max: 1000 }),
  specimenType: stringField('specimenType', { max: 100 }),
  sampleRequirements: stringField('sampleRequirements', { max: 1000 }),
  preparationInstructions: stringField('preparationInstructions', { max: 5000 }),
  preparationInstructionsBn: stringField('preparationInstructionsBn', { max: 5000 }),
  availability: booleanField('availability'),
  popular: booleanField('popular'),
  price: numberField('price', { min: 0, max: 10000000 }),
  discountPrice: nullableNumber('discountPrice', { min: 0, max: 10000000 }),
  description: localizedField('description', { max: 10000 }),
  preparation: localizedField('preparation', { max: 5000 }),
  image: imageField('image'),
  sampleType: stringField('sampleType', { max: 100 }),
  reportingTime: stringField('reportingTime', { max: 100 }),
  reportDeliveryTime: stringField('reportDeliveryTime', { max: 100 }),
  reportDeliveryMinutes: numberField('reportDeliveryMinutes', { min: 0, max: 525600, integer: true }),
  fastingRequired: booleanField('fastingRequired'),
  fastingHours: numberField('fastingHours', { min: 0, max: 72, integer: true }),
  fastingDuration: numberField('fastingDuration', { min: 0, max: 72, integer: true }),
  keywords: stringArrayField('keywords', { maxItems: 50, maxLength: 60 }),
  featured: booleanField('featured'),
  status: enumField('status', CONTENT_STATUSES),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  seo: seoField('seo'),
};

export function validateTestListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = catalogPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const category = queryObjectId(query.category, 'category');
  const featured = queryBoolean(query.featured, 'featured');
  const popular = queryBoolean(query.popular, 'popular');
  const minPrice = queryNumber(query.minPrice, 'minPrice', { min: 0 });
  const maxPrice = queryNumber(query.maxPrice, 'maxPrice', { min: 0 });
  const sortBy = queryEnum(query.sortBy, 'sortBy', ['displayOrder', 'name', 'price', 'createdAt', 'updatedAt', 'popularity', 'featured', 'reportMinutes'], 'displayOrder');
  const sortDirection = queryEnum(query.sortDirection, 'sortDirection', ['asc', 'desc'], 'asc');
  const status = publicOnly
    ? { value: 'published' }
    : queryEnum(query.status, 'status', CONTENT_STATUSES);
  const department = queryObjectId(query.department, 'department');
  const specimen = queryText(query.specimen, 'specimen', { max: 100 });
  const availability = queryBoolean(query.availability, 'availability');
  for (const result of [pagination, search, category, featured, popular, minPrice, maxPrice, status, department, specimen, availability, sortBy, sortDirection]) {
    if (result.error) return result;
  }
  return {
    value: {
      ...pagination.value,
      search: search.value,
      category: category.value,
      department: department.value,
      specimen: specimen.value,
      availability: availability.value,
      featured: featured.value,
      popular: popular.value,
      minPrice: minPrice.value,
      maxPrice: maxPrice.value,
      status: status.value,
      publicOnly,
      sort: sortBy.value === 'featured' ? { featured: -1, displayOrder: 1, _id: 1 }
        : sortBy.value === 'popularity' ? { popular: -1, displayOrder: 1, _id: 1 }
          : sortBy.value === 'price' ? { priceConfigured: -1, price: sortDirection.value === 'asc' ? 1 : -1, _id: 1 }
            : sortBy.value === 'reportMinutes' ? { reportTimeConfigured: -1, reportDeliveryMinutes: sortDirection.value === 'asc' ? 1 : -1, _id: 1 }
          : { [({ name: 'name.en', reportTime: 'reportingTime' })[sortBy.value] || sortBy.value]: sortDirection.value === 'asc' ? 1 : -1, _id: 1 },
    },
  };
}

const testUpdateRules = {
  ...testRules,
  name: localizedField('name', { max: 200 }),
};

export function validateCreateTest(body) {
  return validateBody(body, {
    ...testRules,
  });
}

export function validateUpdateTest(body) {
  const result = validateBody(body, testUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateTestStatus(body) {
  const result = enumField('status', CONTENT_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateTestFeatured(body) {
  if (typeof body?.featured !== 'boolean') {
    return { error: 'featured must be true or false.' };
  }
  return { value: { featured: body.featured } };
}

export function validateTestIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validateTestSlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid test slug is required.' };
  }
  return { value: { slug: params.slug } };
}

export function validateReorderTests(body) {
  if (!Array.isArray(body?.ids) || body.ids.some((id) => typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))) return { error: 'ids must be an array of valid test ids.' };
  if (body.ids.length === 0) return { error: 'ids must contain at least one test id.' };
  if (new Set(body.ids).size !== body.ids.length) return { error: 'ids must not contain duplicates.' };
  const categoryId = objectIdField('categoryId')(body.categoryId);
  if (categoryId.error) return categoryId;
  return { value: { ids: body.ids, categoryId: categoryId.value } };
}
