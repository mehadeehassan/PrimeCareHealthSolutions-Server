import { ActivityLog } from '../Models/ActivityLogModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.action) conditions.push({ action: filters.action });
  if (filters.resource) conditions.push({ resource: filters.resource });
  if (filters.actorId) conditions.push({ actorId: filters.actorId });

  const search = searchFilter(filters.search, [
    'actorName',
    'actorEmail',
    'description',
    'resource',
    'resourceId',
  ]);
  if (search) conditions.push(search);

  if (filters.from || filters.to) {
    const createdAt = {};
    if (filters.from) createdAt.$gte = filters.from;
    if (filters.to) createdAt.$lte = filters.to;
    conditions.push({ createdAt });
  }

  return conditions.length ? { $and: conditions } : {};
}

export const ActivityLogRepository = {
  create(data) {
    return ActivityLog.create(data);
  },
  findById(id) {
    return ActivityLog.findById(id);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      ActivityLog.find(query).sort(sort).skip(skip).limit(limit),
      ActivityLog.countDocuments(query),
    ]);
    return { items, total };
  },
  count(query = {}) {
    return ActivityLog.countDocuments(query);
  },
};
