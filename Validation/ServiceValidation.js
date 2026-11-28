import {
  booleanField,
  enumField,
  imageField,
  localizedField,
  numberField,
  seoField,
  slugField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { CONTENT_STATUSES } from '../Config/Constants.js';
import {
  queryBoolean,
  queryEnum,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const serviceRules = {
  title: localizedField('title', { required: true, max: 200 }),
  slug: slugField('slug'),
  shortDescription: localizedField('shortDescription', { max: 1000 }),
  description: localizedField('description', { max: 20000 }),
  image: imageField('image'),
  icon: stringField('icon', { max: 200 }),
  status: enumField('status', CONTENT_STATUSES),
  featured: booleanField('featured'),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  seo: seoField('seo'),
};

export function validateServiceListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const featured = queryBoolean(query.featured, 'featured');
  const status = publicOnly
    ? { value: 'published' }
    : queryEnum(query.status, 'status', CONTENT_STATUSES);
  if (search.error) return search;
  if (featured.error) return featured;
  if (status.error) return status;
  return {
    value: {
      ...pagination,
      search: search.value,
      featured: featured.value,
      status: status.value,
      publicOnly,
      sort: querySort(
        query,
        {
          displayOrder: 'displayOrder',
          title: 'title.en',
          createdAt: 'createdAt',
          updatedAt: 'updatedAt',
        },
        { displayOrder: 1, 'title.en': 1, _id: 1 },
      ),
    },
  };
}

const serviceUpdateRules = {
  ...serviceRules,
  title: localizedField('title', { max: 200 }),
};

export function validateCreateService(body) {
  return validateBody(body, serviceRules);
}

export function validateUpdateService(body) {
  const result = validateBody(body, serviceUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateServiceStatus(body) {
  const result = enumField('status', CONTENT_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateServiceFeatured(body) {
  if (typeof body?.featured !== 'boolean') {
    return { error: 'featured must be true or false.' };
  }
  return { value: { featured: body.featured } };
}

export function validateServiceIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validateServiceSlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid service slug is required.' };
  }
  return { value: { slug: params.slug } };
}
