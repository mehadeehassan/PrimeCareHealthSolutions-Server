import {
  emailField,
  enumField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { MESSAGE_STATUSES } from '../Config/Constants.js';
import {
  queryDate,
  queryEnum,
  queryPagination,
  queryText,
} from './QueryValidation.js';

const publicMessageRules = {
  name: stringField('name', { required: true, max: 120 }),
  email: emailField('email', { required: true }),
  phone: stringField('phone', { max: 30 }),
  subject: stringField('subject', { required: true, max: 200 }),
  message: stringField('message', { required: true, max: 5000, min: 5 }),
  website: stringField('website', { max: 200 }),
};

export function validateCreateContactMessage(body) {
  return validateBody(body, publicMessageRules);
}

export function validateContactMessageListQuery(query) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const status = queryEnum(query.status, 'status', MESSAGE_STATUSES);
  const from = queryDate(query.from, 'from');
  const to = queryDate(query.to, 'to');
  for (const result of [search, status, from, to]) {
    if (result.error) return result;
  }
  return {
    value: {
      ...pagination,
      search: search.value,
      status: status.value,
      from: from.value,
      to: to.value,
    },
  };
}

export function validateContactMessageNotes(body) {
  const value = body?.adminNotes;
  if (value === undefined || value === null) {
    return { error: 'adminNotes is required.' };
  }
  if (typeof value !== 'string') {
    return { error: 'admin notes must be a string.' };
  }
  const text = value.trim();
  if (text.length > 2000) {
    return { error: 'admin notes must be at most 2000 characters.' };
  }
  return { value: { adminNotes: text } };
}

export function validateContactMessageStatus(body) {
  const result = enumField('status', MESSAGE_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateContactMessageIdParam(params) {
  return validateObjectIdParam('id')(params);
}
