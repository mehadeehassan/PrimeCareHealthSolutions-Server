import {
  emailField,
  isRecord,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import {
  queryEnum,
  queryPagination,
  queryText,
} from './QueryValidation.js';

const rolePattern = /^[a-z][a-z0-9_]{2,40}$/;

function roleField(value) {
  if (value === undefined || value === '') return { error: 'role is required.' };
  if (typeof value !== 'string' || !rolePattern.test(value)) {
    return { error: 'role must use lowercase letters, numbers and underscores.' };
  }
  return { value };
}

function passwordField(value) {
  if (value === undefined || value === '') return { error: 'password is required.' };
  if (typeof value !== 'string') return { error: 'password must be a string.' };
  if (value.length < 8) return { error: 'password must be at least 8 characters.' };
  if (value.length > 128) return { error: 'password must be at most 128 characters.' };
  return { value };
}

function clearableString(field, max) {
  return (value) => {
    if (value === undefined) return { value: undefined };
    if (typeof value !== 'string') return { error: `${field} must be a string.` };
    const text = value.trim();
    if (text.length > max) return { error: `${field} must be at most ${max} characters.` };
    return { value: text };
  };
}

export function validateUserListQuery(query) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const status = queryEnum(query.status, 'status', ['active', 'suspended']);
  const role = queryText(query.role, 'role', { max: 41 });
  if (search.error) return search;
  if (status.error) return status;
  if (role.error) return role;
  if (role.value && !rolePattern.test(role.value)) {
    return { error: 'role must use lowercase letters, numbers and underscores.' };
  }
  return {
    value: {
      ...pagination,
      search: search.value,
      status: status.value,
      role: role.value,
    },
  };
}

export function validateCreateUser(body) {
  return validateBody(body, {
    name: stringField('name', { required: true, max: 120 }),
    email: emailField('email', { required: true }),
    password: passwordField,
    role: roleField,
    phone: stringField('phone', { max: 30 }),
  });
}

export function validateUpdateUser(body) {
  const result = validateBody(body, {
    name: stringField('name', { max: 120 }),
    phone: clearableString('phone', 30),
  });
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateSetUserRole(body) {
  const role = roleField(body?.role);
  if (role.error) return role;
  return { value: { role: role.value } };
}

export function validateSuspendUser(body) {
  if (body !== undefined && !isRecord(body)) {
    return { error: 'Request body must be a JSON object.' };
  }
  const reason = stringField('reason', { max: 500 })(body?.reason);
  if (reason.error) return reason;
  return { value: { reason: reason.value || '' } };
}

export function validateUserIdParam(params) {
  return validateObjectIdParam('id')(params);
}
