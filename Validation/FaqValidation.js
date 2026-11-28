import {
  enumField,
  localizedField,
  numberField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import {
  queryEnum,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const faqRules = {
  question: localizedField('question', { required: true, max: 1000 }),
  answer: localizedField('answer', { required: true, max: 10000 }),
  category: stringField('category', { max: 80 }),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  status: enumField('status', ['published', 'draft']),
};

export function validateFaqListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const category = queryText(query.category, 'category', { max: 80 });
  const status = publicOnly
    ? { value: 'published' }
    : queryEnum(query.status, 'status', ['published', 'draft']);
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
        { displayOrder: 'displayOrder', question: 'question.en', createdAt: 'createdAt' },
        { displayOrder: 1, createdAt: 1, _id: 1 },
      ),
    },
  };
}

const faqUpdateRules = {
  ...faqRules,
  question: localizedField('question', { max: 1000 }),
  answer: localizedField('answer', { max: 10000 }),
};

export function validateCreateFaq(body) {
  return validateBody(body, faqRules);
}

export function validateUpdateFaq(body) {
  const result = validateBody(body, faqUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateFaqStatus(body) {
  const result = enumField('status', ['published', 'draft'], { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateFaqIdParam(params) {
  return validateObjectIdParam('id')(params);
}
