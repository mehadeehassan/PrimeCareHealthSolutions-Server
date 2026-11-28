import { ContactMessage } from '../Models/ContactMessageModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });

  const search = searchFilter(filters.search, [
    'name',
    'email',
    'phone',
    'subject',
    'message',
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

export const ContactMessageRepository = {
  create(data) {
    return ContactMessage.create(data);
  },
  findById(id) {
    return ContactMessage.findById(id);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      ContactMessage.find(query).sort(sort).skip(skip).limit(limit),
      ContactMessage.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return ContactMessage.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return ContactMessage.findByIdAndDelete(id);
  },
  count(query = {}) {
    return ContactMessage.countDocuments(query);
  },
};
