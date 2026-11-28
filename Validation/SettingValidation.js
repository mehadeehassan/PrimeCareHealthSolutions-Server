import {
  arrayField,
  booleanField,
  enumField,
  imageField,
  isRecord,
  localizedField,
  stringField,
  validateBody,
} from '../Common/Validate.js';
import { WEEK_DAYS } from '../Config/Constants.js';

function clearableString(field, max) {
  return (value) => {
    if (value === undefined) return { value: undefined };
    if (typeof value !== 'string') return { error: `${field} must be a string.` };
    const text = value.trim();
    if (text.length > max) return { error: `${field} must be at most ${max} characters.` };
    return { value: text };
  };
}

function clearableEmail(value) {
  if (value === undefined) return { value: undefined };
  if (typeof value !== 'string') return { error: 'email must be a string.' };
  const text = value.trim().toLowerCase();
  if (!text) return { value: '' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) || text.length > 254) {
    return { error: 'email must be a valid email address.' };
  }
  return { value: text };
}

function clearableUrl(field) {
  return (value) => {
    if (value === undefined) return { value: undefined };
    if (typeof value !== 'string') return { error: `${field} must be a string.` };
    const text = value.trim();
    if (!text) return { value: '' };
    try {
      const url = new URL(text);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return { error: `${field} must be a valid http(s) URL.` };
      }
    } catch {
      return { error: `${field} must be a valid http(s) URL.` };
    }
    return { value: text };
  };
}

function openingHourItem(value) {
  if (!isRecord(value)) return { error: 'must be an object.' };
  if (!WEEK_DAYS.includes(value.day)) {
    return { error: `day must be one of: ${WEEK_DAYS.join(', ')}.` };
  }
  const open = stringField('open', { max: 10 })(value.open);
  if (open.error) return open;
  const close = stringField('close', { max: 10 })(value.close);
  if (close.error) return close;
  const closed = booleanField('closed')(value.closed);
  if (closed.error) return closed;
  return {
    value: {
      day: value.day,
      open: open.value || '',
      close: close.value || '',
      closed: closed.value === true,
    },
  };
}

function socialLinksRule(value) {
  if (value === undefined) return { value: undefined };
  if (!isRecord(value)) return { error: 'socialLinks must be an object.' };
  const fields = ['facebook', 'instagram', 'youtube', 'linkedin', 'x'];
  const links = {};
  for (const field of fields) {
    const result = clearableUrl(`socialLinks.${field}`)(value[field]);
    if (result.error) return result;
    if (result.value !== undefined) links[field] = result.value;
  }
  return { value: links };
}

const settingRules = {
  centerName: stringField('centerName', { max: 200 }),
  address: localizedField('address', { max: 500 }),
  phone: clearableString('phone', 50),
  whatsapp: clearableString('whatsapp', 50),
  email: clearableEmail,
  openingHours: arrayField('openingHours', openingHourItem, { maxItems: 7 }),
  socialLinks: socialLinksRule,
  logo: imageField('logo'),
  favicon: imageField('favicon'),
  defaultLanguage: enumField('defaultLanguage', ['en', 'bn']),
  testCatalogDefaultSort: enumField('testCatalogDefaultSort', ['recommended', 'name-asc', 'price-asc', 'price-desc', 'popular', 'newest', 'fastest-report']),
  currency: clearableString('currency', 3),
  mapLink: clearableUrl('mapLink'),
};

export function validateSettingUpdate(body) {
  const result = validateBody(body, settingRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one settings field is required.' };
  }
  return result;
}
