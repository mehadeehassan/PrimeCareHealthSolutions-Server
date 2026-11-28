import {
  booleanField,
  imageField,
  localizedField,
  numberField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import {
  queryBoolean,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const testimonialRules = {
  name: stringField('name', { required: true, max: 120 }),
  designation: localizedField('designation', { max: 200 }),
  message: localizedField('message', { required: true, max: 3000 }),
  rating: numberField('rating', { min: 1, max: 5, integer: true }),
  image: imageField('image'),
  isVisible: booleanField('isVisible'),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
};

export function validateTestimonialListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const isVisible = publicOnly
    ? { value: true }
    : queryBoolean(query.isVisible, 'isVisible');
  if (search.error) return search;
  if (isVisible.error) return isVisible;
  return {
    value: {
      ...pagination,
      search: search.value,
      isVisible: isVisible.value,
      publicOnly,
      sort: querySort(
        query,
        { displayOrder: 'displayOrder', name: 'name', createdAt: 'createdAt' },
        { displayOrder: 1, createdAt: -1, _id: 1 },
      ),
    },
  };
}

const testimonialUpdateRules = {
  ...testimonialRules,
  message: localizedField('message', { max: 3000 }),
};

export function validateCreateTestimonial(body) {
  return validateBody(body, testimonialRules);
}

export function validateUpdateTestimonial(body) {
  const result = validateBody(body, testimonialUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateTestimonialVisibility(body) {
  if (typeof body?.isVisible !== 'boolean') {
    return { error: 'isVisible must be true or false.' };
  }
  return { value: { isVisible: body.isVisible } };
}

export function validateTestimonialIdParam(params) {
  return validateObjectIdParam('id')(params);
}
