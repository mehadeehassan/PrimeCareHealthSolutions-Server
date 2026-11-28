// Consistent API response envelopes.
export function sendSuccess(res, data, { status = 200, message = 'OK', pagination } = {}) {
  const body = { success: true, message };
  if (data !== undefined) body.data = data;
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}

export function sendError(res, status, message, details = undefined) {
  const body = { success: false, message };
  if (details !== undefined) body.details = details;
  return res.status(status).json(body);
}

export function sendCreated(res, data, message = 'Created successfully.') {
  return sendSuccess(res, data, { status: 201, message });
}

export function sendDeleted(res, message = 'Deleted successfully.') {
  return sendSuccess(res, undefined, { message });
}
