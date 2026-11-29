import { isRecord } from '../Common/Validate.js';

export const SUPPORTED_TRANSLATION_LOCALES = ['en', 'bn'];

function inspectDictionary(dictionary, label) {
  if (!isRecord(dictionary)) return { error: `${label} must be a JSON object.` };

  const paths = [];
  const stack = [{ value: dictionary, path: '', depth: 0 }];
  let totalBytes = 0;

  while (stack.length) {
    const { value, path, depth } = stack.pop();
    if (depth > 12) return { error: `${label} is nested too deeply.` };
    const entries = Object.entries(value);
    if (depth > 0 && entries.length === 0) {
      return { error: `${label} contains an empty message group.` };
    }

    for (const [key, child] of entries) {
      if (!key || ['__proto__', 'constructor', 'prototype'].includes(key)) {
        return { error: `${label} contains an invalid key.` };
      }
      const currentPath = path ? `${path}.${key}` : key;
      if (typeof child === 'string') {
        if (child.length > 20000) return { error: `${label}.${currentPath} is too long.` };
        totalBytes += Buffer.byteLength(child, 'utf8') + Buffer.byteLength(key, 'utf8');
        paths.push(currentPath);
      } else if (isRecord(child)) {
        stack.push({ value: child, path: currentPath, depth: depth + 1 });
      } else {
        return { error: `${label}.${currentPath} must be text or a nested object.` };
      }
      if (paths.length + stack.length > 12000) {
        return { error: `${label} has too many messages.` };
      }
    }
  }

  if (paths.length === 0) return { error: `${label} cannot be empty.` };
  if (totalBytes > 900000) return { error: `${label} exceeds the supported catalog size.` };
  return { paths: paths.sort() };
}

export function validateTranslationLocaleParam(params) {
  if (!SUPPORTED_TRANSLATION_LOCALES.includes(params?.locale)) {
    return { error: 'locale must be en or bn.' };
  }
  return { value: { locale: params.locale } };
}

export function validateTranslationUpdate(body) {
  if (!isRecord(body) || !isRecord(body.messages)) {
    return { error: 'messages must contain English and Bangla catalogs.' };
  }
  const keys = Object.keys(body.messages).sort();
  const expectedKeys = [...SUPPORTED_TRANSLATION_LOCALES].sort();
  if (JSON.stringify(keys) !== JSON.stringify(expectedKeys)) {
    return { error: 'messages must contain only en and bn catalogs.' };
  }

  const english = inspectDictionary(body.messages.en, 'messages.en');
  if (english.error) return english;
  const bangla = inspectDictionary(body.messages.bn, 'messages.bn');
  if (bangla.error) return bangla;
  if (JSON.stringify(english.paths) !== JSON.stringify(bangla.paths)) {
    return { error: 'English and Bangla catalogs must have identical message keys.' };
  }

  return {
    value: { messages: body.messages },
    messageCount: english.paths.length,
  };
}
