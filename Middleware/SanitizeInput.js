import { stripDangerousKeys } from '../Utils/Sanitize.js';

// Removes keys such as $gt from JSON bodies. Validation still treats every
// client value as untrusted.
export function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  return next();
}
