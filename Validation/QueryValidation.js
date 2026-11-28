import {
  isObjectId,
  parseBooleanQuery,
  parsePagination,
  parseSort,
} from '../Common/Validate.js';

export function queryText(value, field, { max = 120 } = {}) {
  if (value === undefined || value === '') return { value: '' };
  if (typeof value !== 'string') return { error: `${field} must be a string.` };
  if (value.length > max) return { error: `${field} must be at most ${max} characters.` };
  return { value: value.trim() };
}

export function queryEnum(value, field, values, fallback = undefined) {
  if (value === undefined || value === '') return { value: fallback };
  if (typeof value !== 'string' || !values.includes(value)) {
    return { error: `${field} must be one of: ${values.join(', ')}.` };
  }
  return { value };
}

export function queryObjectId(value, field) {
  if (value === undefined || value === '') return { value: undefined };
  if (!isObjectId(value)) return { error: `${field} must be a valid id.` };
  return { value };
}

export function queryBoolean(value, field) {
  if (value === undefined || value === '') return { value: undefined };
  const parsed = parseBooleanQuery(value);
  if (parsed === undefined) return { error: `${field} must be true or false.` };
  return { value: parsed };
}

export function queryNumber(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === '') return { value: undefined };
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    return { error: `${field} must be a number between ${min} and ${max}.` };
  }
  return { value: number };
}

export function queryDate(value, field) {
  if (value === undefined || value === '') return { value: undefined };
  if (typeof value !== 'string') return { error: `${field} must be a date string.` };
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return { error: `${field} must be a valid date.` };
  return { value: date };
}

export function queryPagination(query, options = {}) {
  return parsePagination(query, options);
}

export function catalogPagination(query = {}) {
  for (const [field, min, max] of [['page', 1, 1000000], ['limit', 1, 100]]) {
    const raw = query[field];
    if (raw === undefined || raw === '') continue;
    if (typeof raw !== 'string' || !/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
      return { error: `${field} must be a whole number between ${min} and ${max}.` };
    }
  }
  return { value: parsePagination(query) };
}

export function querySort(query, allowedFields, fallback) {
  return parseSort(query, allowedFields, fallback);
}
