// Small helpers used by controllers and services.
export class AppError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

export function actorFromRequest(req) {
  return {
    id: req.auth?.user?.id || '',
    name: req.auth?.user?.name || 'System',
    email: req.auth?.user?.email || '',
    role: req.auth?.user?.role || '',
    ip: req.ip || '',
    userAgent: req.get('user-agent') || '',
  };
}
