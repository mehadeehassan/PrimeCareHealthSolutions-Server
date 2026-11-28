import { AppError } from '../Utils/AppError.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    const body = { success: false, message: error.message };
    if (error.details !== undefined) body.details = error.details;
    return res.status(error.status).json(body);
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body contains invalid JSON.' });
  }

  if (error?.name === 'ValidationError') {
    const details = Object.values(error.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      details,
    });
  }

  if (error?.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid id or field value.' });
  }

  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `A record with this ${field} already exists.`,
    });
  }

  if (error?.status === 403 && /CORS/i.test(error.message || '')) {
    return res.status(403).json({ success: false, message: 'Origin is not allowed by CORS.' });
  }

  const status = Number(error?.status) >= 400 && Number(error?.status) < 600 ? Number(error.status) : 500;
  if (status >= 500) {
    console.error('Unhandled API error', {
      method: req.method,
      path: req.originalUrl,
      message: error?.message,
      stack: error?.stack,
    });
  }

  return res.status(status).json({
    success: false,
    message: status >= 500 ? 'Internal server error.' : error.message || 'Request failed.',
  });
}
