import {
  enumField,
  imageField,
  localizedField,
  numberField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { ACTIVE_STATUSES } from '../Config/Constants.js';
import {
  queryEnum,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const galleryRules = {
  title: localizedField('title', { required: true, max: 200 }),
  category: stringField('category', { max: 80 }),
  image: imageField('image', { required: true }),
  caption: localizedField('caption', { max: 1000 }),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  status: enumField('status', ACTIVE_STATUSES),
};

export function validateGalleryListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const category = queryText(query.category, 'category', { max: 80 });
  const status = publicOnly
    ? { value: 'active' }
    : queryEnum(query.status, 'status', ACTIVE_STATUSES);
  if (search.error) return search;
  if (category.error) return category;
  if (status.error) return status;
  return {
    value: {
      ...pagination,
      search: search.value,
      category: category.value,
      status: status.value,
      publicOnly,
      sort: querySort(
        query,
        { displayOrder: 'displayOrder', title: 'title.en', createdAt: 'createdAt' },
        { displayOrder: 1, createdAt: -1, _id: 1 },
      ),
    },
  };
}

const galleryUpdateRules = {
  ...galleryRules,
  title: localizedField('title', { max: 200 }),
  image: imageField('image'),
};

export function validateCreateGallery(body) {
  return validateBody(body, galleryRules);
}

export function validateUpdateGallery(body) {
  const result = validateBody(body, galleryUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateGalleryIdParam(params) {
  return validateObjectIdParam('id')(params);
}
