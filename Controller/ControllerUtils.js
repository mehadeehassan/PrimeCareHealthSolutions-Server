import { actorFromRequest } from '../Utils/AppError.js';
import { ActivityLogService } from '../Service/ActivityLogService.js';

export function currentActor(req) {
  return actorFromRequest(req);
}

export async function recordActivity(req, entry) {
  await ActivityLogService.record(currentActor(req), entry);
}

export function statusAction(status) {
  if (status === 'published') return 'publish';
  if (status === 'archived') return 'archive';
  if (status === 'draft') return 'unpublish';
  return 'status_change';
}

export function displayName(document) {
  if (!document) return '';
  if (document.name?.en) return document.name.en;
  if (document.title?.en) return document.title.en;
  if (document.question?.en) return document.question.en;
  if (typeof document.name === 'string') return document.name;
  return '';
}

export function documentId(document) {
  return document?._id ? String(document._id) : '';
}
