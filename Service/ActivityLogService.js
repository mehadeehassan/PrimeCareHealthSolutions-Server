import { AppError } from '../Utils/AppError.js';
import { ActivityLogRepository } from '../Repository/ActivityLogRepository.js';
import { redactSecrets } from '../Utils/Sanitize.js';
import { paginationMeta } from '../Common/Validate.js';

export function ensureFound(document, label = 'Resource') {
  if (!document) throw new AppError(404, `${label} not found.`);
  return document;
}

export function statusActivity(status, previousStatus) {
  if (status === 'published') return previousStatus === 'published' ? 'update' : 'publish';
  if (status === 'archived') return 'archive';
  if (previousStatus === 'published') return 'unpublish';
  return 'status_change';
}

export const ActivityLogService = {
  async record(actor, { action, resource, resourceId = '', description = '', metadata = {}, createdAt }) {
    try {
      await ActivityLogRepository.create({
        actorId: actor?.id || '',
        actorName: actor?.name || '',
        actorEmail: actor?.email || '',
        actorRole: actor?.role || '',
        action,
        resource,
        resourceId: String(resourceId || ''),
        description,
        metadata: redactSecrets(metadata),
        ...(createdAt instanceof Date ? { createdAt } : {}),
        ip: actor?.ip || '',
        userAgent: actor?.userAgent || '',
      });
    } catch (error) {
      // Audit logging must never break the main operation.
      console.error('Failed to write activity log', error);
    }
  },

  async list(filters) {
    const { items, total } = await ActivityLogRepository.list(filters, {
      sort: { createdAt: -1, _id: -1 },
      skip: filters.skip,
      limit: filters.limit,
    });
    return {
      items,
      pagination: paginationMeta(total, filters.page, filters.limit),
    };
  },

  async getById(id) {
    return ensureFound(await ActivityLogRepository.findById(id), 'Activity log');
  },
};
