// Removes MongoDB operator keys from request bodies and redacts secrets from
// activity-log metadata.
const DANGEROUS_KEY = /^\$/;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripDangerousKeys(value) {
  if (Array.isArray(value)) return value.map(stripDangerousKeys);
  if (typeof value !== 'object' || value === null) return value;

  const clean = {};
  for (const [key, nested] of Object.entries(value)) {
    if (DANGEROUS_KEY.test(key) || RESERVED_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(nested);
  }
  return clean;
}

const SECRET_KEY = /password|token|secret|authorization|cookie/i;

export function redactSecrets(value, depth = 0) {
  if (depth > 4) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redactSecrets(item, depth + 1));
  if (typeof value !== 'object' || value === null) return value;

  const clean = {};
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) {
      clean[key] = '[redacted]';
    } else {
      clean[key] = redactSecrets(nested, depth + 1);
    }
  }
  return clean;
}
