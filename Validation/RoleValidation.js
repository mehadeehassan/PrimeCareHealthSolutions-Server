import {
  stringArrayField,
  stringField,
  validateBody,
} from '../Common/Validate.js';

const namePattern = /^[a-z][a-z0-9_]{2,40}$/;

function roleNameField(value) {
  if (typeof value !== 'string' || !namePattern.test(value)) {
    return { error: 'name must use lowercase letters, numbers and underscores (3-41 characters).' };
  }
  return { value };
}

function permissionsField(value) {
  const result = stringArrayField('permissions', { maxItems: 300, maxLength: 60 })(value);
  if (result.error) return result;
  if (!result.value || result.value.length === 0) {
    return { error: 'At least one permission is required.' };
  }
  return { value: [...new Set(result.value)] };
}

export function validateCreateRole(body) {
  return validateBody(body, {
    name: roleNameField,
    label: stringField('label', { required: true, max: 80 }),
    description: stringField('description', { max: 500 }),
    permissions: permissionsField,
  });
}

export function validateUpdateRole(body) {
  const result = validateBody(body, {
    label: stringField('label', { max: 80 }),
    description: stringField('description', { max: 500 }),
    permissions: permissionsField,
  });
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateRolePermissions(body) {
  const result = permissionsField(body?.permissions);
  if (result.error) return result;
  return { value: { permissions: result.value } };
}
