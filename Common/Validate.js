// Shared validation helpers. Validators return { value } on success or
// { error } on failure, matching the reference project's convention.
import mongoose from 'mongoose';

export function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isObjectId(value) {
  return typeof value === 'string' && mongoose.isValidObjectId(value);
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isEmail(value) {
  return (
    typeof value === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) &&
    value.length <= 254
  );
}

export function isSafeUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeImageUrl(value) {
  if (isSafeUrl(value)) return true;
  // Allow same-origin static assets such as /images/doctor.jpg. Restrict the
  // path to avoid protocol-relative URLs and traversal outside the asset root.
  return /^\/(?!\/)(?!.*(?:\.\.|\\))[A-Za-z0-9/_\-.]+(?:\?[A-Za-z0-9_=&%-]*)?$/.test(value);
}

export function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const pageValue = Number.parseInt(query.page, 10);
  const limitValue = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const limit =
    Number.isFinite(limitValue) && limitValue > 0
      ? Math.min(limitValue, maxLimit)
      : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

export function paginationMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function parseBooleanQuery(value, fallback = undefined) {
  if (value === undefined) return fallback;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return fallback;
}

export function parseSort(query = {}, allowedFields, fallback = { createdAt: -1 }) {
  const field = allowedFields[query.sortBy];
  if (!field) return fallback;
  const direction = String(query.sortDirection || 'desc').toLowerCase() === 'asc' ? 1 : -1;
  return { [field]: direction, _id: 1 };
}

export function searchFilter(search, fields) {
  if (typeof search !== 'string' || !search.trim()) return null;
  const expression = { $regex: escapeRegex(search.trim()), $options: 'i' };
  return { $or: fields.map((field) => ({ [field]: expression })) };
}

// ---------------------------------------------------------------------------
// Body validation
// ---------------------------------------------------------------------------

export function validateBody(body, rules) {
  if (!isRecord(body)) return { error: 'Request body must be a JSON object.' };
  const value = {};
  for (const [field, rule] of Object.entries(rules)) {
    const result = rule(body[field], body);
    if (result?.error) return { error: result.error };
    if (result && result.value !== undefined) value[field] = result.value;
  }
  return { value };
}

function describe(field) {
  return field.replace(/([A-Z])/g, ' $1').toLowerCase();
}

export function stringField(field, { required = false, max = 500, min = 0 } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (typeof value !== 'string') return { error: `${describe(field)} must be a string.` };
    const text = value.trim();
    if (text.length < min) {
      return { error: `${describe(field)} must be at least ${min} characters.` };
    }
    if (text.length > max) {
      return { error: `${describe(field)} must be at most ${max} characters.` };
    }
    return { value: text };
  };
}

export function slugField(field = 'slug', { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (typeof value !== 'string') return { error: `${describe(field)} must be a string.` };
    const text = value.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text)) {
      return {
        error: `${describe(field)} may contain lowercase letters, numbers and single hyphens only.`,
      };
    }
    if (text.length > 140) return { error: `${describe(field)} must be at most 140 characters.` };
    return { value: text };
  };
}

export function localizedField(
  field,
  { required = false, max = 2000, requireBangla = false } = {},
) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (typeof value === 'string') {
      const text = value.trim();
      if (!text && required) return { error: `${describe(field)} is required.` };
      if (text.length > max) {
        return { error: `${describe(field)} must be at most ${max} characters.` };
      }
      return { value: { en: text, bn: '' } };
    }
    if (!isRecord(value)) {
      return { error: `${describe(field)} must be an object with en and bn text.` };
    }
    const en = typeof value.en === 'string' ? value.en.trim() : '';
    const bn = typeof value.bn === 'string' ? value.bn.trim() : '';
    if (required && !en) return { error: `${describe(field)}.en is required.` };
    if (requireBangla && !bn) return { error: `${describe(field)}.bn is required.` };
    if (en.length > max) {
      return { error: `${describe(field)}.en must be at most ${max} characters.` };
    }
    if (bn.length > max) {
      return { error: `${describe(field)}.bn must be at most ${max} characters.` };
    }
    return { value: { en, bn } };
  };
}

export function imageField(field = 'image', { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (typeof value === 'string') {
      if (!isSafeImageUrl(value)) return { error: `${describe(field)} must be a valid image URL or root-relative asset path.` };
      return { value: { url: value.trim(), publicId: '' } };
    }
    if (!isRecord(value)) return { error: `${describe(field)} must be an object.` };
    const url = typeof value.url === 'string' ? value.url.trim() : '';
    const publicId = typeof value.publicId === 'string' ? value.publicId.trim() : '';
    if (!url) {
      if (required) return { error: `${describe(field)}.url is required.` };
      return { value: { url: '', publicId: '' } };
    }
    if (!isSafeImageUrl(url)) return { error: `${describe(field)}.url must be a valid image URL or root-relative asset path.` };
    const altText = localizedField(`${field}.altText`, { max: 300 })(value.altText);
    if (altText.error) return altText;
    const originalFilename = stringField(`${field}.originalFilename`, { max: 255 })(value.originalFilename);
    if (originalFilename.error) return originalFilename;
    const resourceType = enumField(`${field}.resourceType`, ['image'])(value.resourceType);
    if (resourceType.error) return resourceType;
    const width = numberField(`${field}.width`, { min: 1, max: 20000, integer: true })(value.width);
    if (width.error) return width;
    const height = numberField(`${field}.height`, { min: 1, max: 20000, integer: true })(value.height);
    if (height.error) return height;
    const format = stringField(`${field}.format`, { max: 20 })(value.format);
    if (format.error) return format;
    const bytes = numberField(`${field}.bytes`, { min: 0, max: 100_000_000, integer: true })(value.bytes);
    if (bytes.error) return bytes;
    return {
      value: {
        url,
        publicId,
        ...(altText.value ? { altText: altText.value } : {}),
        ...(originalFilename.value ? { originalFilename: originalFilename.value } : {}),
        ...(resourceType.value ? { resourceType: resourceType.value } : {}),
        ...(width.value !== undefined ? { width: width.value } : {}),
        ...(height.value !== undefined ? { height: height.value } : {}),
        ...(format.value ? { format: format.value } : {}),
        ...(bytes.value !== undefined ? { bytes: bytes.value } : {}),
      },
    };
  };
}

export function seoField(field = 'seo') {
  return (value) => {
    if (value === undefined || value === null) return { value: undefined };
    if (!isRecord(value)) return { error: `${describe(field)} must be an object.` };
    const metaTitle = localizedField(`${field}.metaTitle`, { max: 200 })(value.metaTitle);
    if (metaTitle.error) return metaTitle;
    const metaDescription = localizedField(`${field}.metaDescription`, { max: 400 })(
      value.metaDescription,
    );
    if (metaDescription.error) return metaDescription;
    const keywords = stringArrayField(`${field}.keywords`, { maxItems: 30, maxLength: 60 })(
      value.keywords,
    );
    if (keywords.error) return keywords;
    const ogImage = imageField(`${field}.ogImage`)(value.ogImage);
    if (ogImage.error) return ogImage;
    return {
      value: {
        metaTitle: metaTitle.value || { en: '', bn: '' },
        metaDescription: metaDescription.value || { en: '', bn: '' },
        keywords: keywords.value || [],
        ogImage: ogImage.value || { url: '', publicId: '' },
      },
    };
  };
}

export function objectIdField(field, { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (!isObjectId(value)) return { error: `${describe(field)} must be a valid id.` };
    return { value };
  };
}

export function enumField(field, values, { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (!values.includes(value)) {
      return { error: `${describe(field)} must be one of: ${values.join(', ')}.` };
    }
    return { value };
  };
}

export function numberField(
  field,
  { required = false, min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = {},
) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    const number = Number(value);
    if (!Number.isFinite(number)) return { error: `${describe(field)} must be a number.` };
    if (integer && !Number.isInteger(number)) {
      return { error: `${describe(field)} must be a whole number.` };
    }
    if (number < min || number > max) {
      return { error: `${describe(field)} must be between ${min} and ${max}.` };
    }
    return { value: number };
  };
}

export function booleanField(field) {
  return (value) => {
    if (value === undefined || value === null) return { value: undefined };
    if (typeof value !== 'boolean') return { error: `${describe(field)} must be true or false.` };
    return { value };
  };
}

export function emailField(field = 'email', { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (!isEmail(value)) return { error: `${describe(field)} must be a valid email address.` };
    return { value: value.trim().toLowerCase() };
  };
}

export function phoneField(field = 'phone', { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (typeof value !== 'string') return { error: `${describe(field)} must be a string.` };
    const text = value.trim();
    if (!/^\+?[0-9][0-9\s-]{5,19}$/.test(text)) {
      return { error: `${describe(field)} must be a valid phone number.` };
    }
    return { value: text };
  };
}

export function urlField(field, { required = false } = {}) {
  return (value) => {
    if (value === undefined || value === null || value === '') {
      if (required) return { error: `${describe(field)} is required.` };
      return { value: undefined };
    }
    if (!isSafeUrl(value)) return { error: `${describe(field)} must be a valid http(s) URL.` };
    return { value: value.trim() };
  };
}

export function stringArrayField(field, { maxItems = 50, maxLength = 100 } = {}) {
  return (value) => {
    if (value === undefined || value === null) return { value: undefined };
    if (!Array.isArray(value)) return { error: `${describe(field)} must be an array.` };
    if (value.length > maxItems) {
      return { error: `${describe(field)} may contain at most ${maxItems} items.` };
    }
    const items = [];
    for (const item of value) {
      if (typeof item !== 'string') {
        return { error: `${describe(field)} items must be strings.` };
      }
      const text = item.trim();
      if (text.length > maxLength) {
        return { error: `${describe(field)} items must be at most ${maxLength} characters.` };
      }
      if (text) items.push(text);
    }
    return { value: items };
  };
}

export function arrayField(field, itemValidator, { maxItems = 50 } = {}) {
  return (value) => {
    if (value === undefined || value === null) return { value: undefined };
    if (!Array.isArray(value)) return { error: `${describe(field)} must be an array.` };
    if (value.length > maxItems) {
      return { error: `${describe(field)} may contain at most ${maxItems} items.` };
    }
    const items = [];
    for (let index = 0; index < value.length; index += 1) {
      const result = itemValidator(value[index], index);
      if (result?.error) return { error: `${describe(field)}[${index}]: ${result.error}` };
      items.push(result.value);
    }
    return { value: items };
  };
}

// ---------------------------------------------------------------------------
// Query / params validation
// ---------------------------------------------------------------------------

export function validateObjectIdParam(paramName) {
  return (params) => {
    if (!isObjectId(params?.[paramName])) {
      return { error: `A valid ${paramName} is required.` };
    }
    return { value: { [paramName]: params[paramName] } };
  };
}

export function validateSlugParam(paramName = 'slug') {
  return (params) => {
    const value = params?.[paramName];
    if (typeof value !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
      return { error: `A valid ${paramName} is required.` };
    }
    return { value: { [paramName]: value } };
  };
}

export function validateRoleNameParam(params) {
  const value = params?.name;
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_]{2,40}$/.test(value)) {
    return { error: 'A valid role name is required.' };
  }
  return { value: { name: value } };
}

// Express middleware that stores validated input on req.validated.
export function validate(schema) {
  return (req, res, next) => {
    const validated = {};
    for (const section of ['body', 'query', 'params']) {
      const validator = schema[section];
      if (!validator) continue;
      const result = validator(req[section], req);
      if (result?.error) {
        return res.status(400).json({ success: false, message: result.error });
      }
      validated[section] = result?.value ?? req[section];
    }
    req.validated = { ...req.validated, ...validated };
    return next();
  };
}
