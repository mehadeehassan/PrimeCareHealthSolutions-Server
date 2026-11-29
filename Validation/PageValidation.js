import {
  enumField,
  localizedField,
  numberField,
  seoField,
  slugField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { PAGE_TYPES } from '../Config/Constants.js';
import {
  queryEnum,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const pageRules = {
  title: localizedField('title', { required: true, max: 200 }),
  slug: slugField('slug'),
  type: enumField('type', PAGE_TYPES),
  excerpt: localizedField('excerpt', { max: 2000 }),
  content: localizedField('content', { max: 100000 }),
  seo: seoField('seo'),
  status: enumField('status', ['draft', 'published']),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
};

export function validatePageListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const status = publicOnly
    ? { value: 'published' }
    : queryEnum(query.status, 'status', ['draft', 'published']);
  const type = queryEnum(query.type, 'type', PAGE_TYPES);
  if (search.error) return search;
  if (status.error) return status;
  if (type.error) return type;
  return {
    value: {
      ...pagination,
      search: search.value,
      status: status.value,
      type: type.value,
      publicOnly,
      sort: querySort(
        query,
        { displayOrder: 'displayOrder', title: 'title.en', createdAt: 'createdAt' },
        { displayOrder: 1, 'title.en': 1, _id: 1 },
      ),
    },
  };
}

const pageUpdateRules = {
  ...pageRules,
  title: localizedField('title', { max: 200 }),
};

export function validateCreatePage(body) {
  return validateBody(body, pageRules);
}

export function validateUpdatePage(body) {
  const result = validateBody(body, pageUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validatePageStatus(body) {
  const result = enumField('status', ['draft', 'published'], { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validatePageIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validatePageSlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid page slug is required.' };
  }
  return { value: { slug: params.slug } };
}
