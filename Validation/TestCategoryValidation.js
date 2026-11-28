import {
  booleanField,
  enumField,
  imageField,
  localizedField,
  numberField,
  objectIdField,
  slugField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { ACTIVE_STATUSES } from '../Config/Constants.js';
import {
  catalogPagination,
  queryObjectId,
  queryEnum,
  querySort,
  queryText,
} from './QueryValidation.js';

const categoryRules = {
  name: localizedField('name', { required: true, max: 200 }),
  slug: slugField('slug'),
  description: localizedField('description', { max: 5000 }),
  image: imageField('image'),
  icon: stringField('icon', { max: 200 }),
  status: enumField('status', ACTIVE_STATUSES),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  departmentId: objectIdField('departmentId', { required: true }),
  code: stringField('code', { max: 50 }),
  featured: booleanField('featured'),
};

export function validateTestCategoryListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = catalogPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const status = publicOnly
    ? { value: 'active' }
    : queryEnum(query.status, 'status', ACTIVE_STATUSES);
  const department = queryObjectId(query.department, 'department');
  if (pagination.error) return pagination;
  if (search.error) return search;
  if (status.error) return status;
  if (department.error) return department;
  const sortBy = queryEnum(query.sortBy, 'sortBy', ['displayOrder', 'name', 'createdAt', 'featured']);
  const sortDirection = queryEnum(query.sortDirection, 'sortDirection', ['asc', 'desc']);
  if (sortBy.error) return sortBy;
  if (sortDirection.error) return sortDirection;
  return {
    value: {
      ...pagination.value,
      search: search.value,
      status: status.value,
      department: department.value,
      publicOnly,
      sort: querySort(
        { ...query, sortBy: sortBy.value, sortDirection: sortDirection.value },
        { displayOrder: 'displayOrder', name: 'name.en', createdAt: 'createdAt', featured: 'featured' },
        { displayOrder: 1, 'name.en': 1, _id: 1 },
      ),
    },
  };
}

const categoryUpdateRules = {
  ...categoryRules,
  name: localizedField('name', { max: 200 }),
  departmentId: objectIdField('departmentId'),
};

export function validateCreateTestCategory(body) {
  return validateBody(body, categoryRules);
}

export function validateUpdateTestCategory(body) {
  const result = validateBody(body, categoryUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateTestCategoryStatus(body) {
  const result = enumField('status', ACTIVE_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateTestCategoryIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validateTestCategorySlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid test category slug is required.' };
  }
  return { value: { slug: params.slug } };
}

export function validateReorderTestCategories(body) {
  if (!Array.isArray(body?.ids) || body.ids.some((id) => typeof id !== 'string' || !/^[a-f\d]{24}$/i.test(id))) return { error: 'ids must be an array of valid category ids.' };
  if (body.ids.length === 0) return { error: 'ids must contain at least one category id.' };
  if (new Set(body.ids).size !== body.ids.length) return { error: 'ids must not contain duplicates.' };
  const departmentId = objectIdField('departmentId')(body.departmentId);
  if (departmentId.error) return departmentId;
  return { value: { ids: body.ids, departmentId: departmentId.value } };
}
