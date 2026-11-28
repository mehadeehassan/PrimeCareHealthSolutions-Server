import {
  booleanField,
  enumField,
  imageField,
  localizedField,
  numberField,
  slugField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { ACTIVE_STATUSES } from '../Config/Constants.js';
import {
  catalogPagination,
  queryEnum,
  querySort,
  queryText,
} from './QueryValidation.js';

const departmentRules = {
  name: localizedField('name', { required: true, max: 200 }),
  slug: slugField('slug'),
  description: localizedField('description', { max: 5000 }),
  image: imageField('image'),
  icon: stringField('icon', { max: 200 }),
  status: enumField('status', ACTIVE_STATUSES),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  code: stringField('code', { max: 50 }),
  featured: booleanField('featured'),
};

export function validateDepartmentListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = catalogPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const status = publicOnly
    ? { value: 'active' }
    : queryEnum(query.status, 'status', ACTIVE_STATUSES);
  if (pagination.error) return pagination;
  if (search.error) return search;
  if (status.error) return status;
  const sortBy = queryEnum(query.sortBy, 'sortBy', ['displayOrder', 'name', 'createdAt', 'featured']);
  const sortDirection = queryEnum(query.sortDirection, 'sortDirection', ['asc', 'desc']);
  if (sortBy.error) return sortBy;
  if (sortDirection.error) return sortDirection;
  return {
    value: {
      ...pagination.value,
      search: search.value,
      status: status.value,
      publicOnly,
      sort: querySort(
        { ...query, sortBy: sortBy.value, sortDirection: sortDirection.value },
        { displayOrder: 'displayOrder', name: 'name.en', createdAt: 'createdAt', featured: 'featured' },
        { displayOrder: 1, 'name.en': 1, _id: 1 },
      ),
    },
  };
}

const departmentUpdateRules = {
  ...departmentRules,
  name: localizedField('name', { max: 200 }),
};

export function validateCreateDepartment(body) {
  return validateBody(body, departmentRules);
}

export function validateUpdateDepartment(body) {
  const result = validateBody(body, departmentUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateDepartmentStatus(body) {
  const result = enumField('status', ACTIVE_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateDepartmentIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validateDepartmentSlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid department slug is required.' };
  }
  return { value: { slug: params.slug } };
}

export function validateReorderDepartments(body) {
  if (!Array.isArray(body?.ids) || body.ids.some((id) => typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))) return { error: 'ids must be an array of valid department ids.' };
  if (body.ids.length === 0) return { error: 'ids must contain at least one department id.' };
  if (new Set(body.ids).size !== body.ids.length) return { error: 'ids must not contain duplicates.' };
  return { value: { ids: body.ids } };
}
