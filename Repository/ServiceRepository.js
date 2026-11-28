import { Service } from '../Models/ServiceModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'published' });
  if (typeof filters.featured === 'boolean') conditions.push({ featured: filters.featured });

  const search = searchFilter(filters.search, [
    'title.en',
    'title.bn',
    'shortDescription.en',
    'description.en',
  ]);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const ServiceRepository = {
  create(data) {
    return Service.create(data);
  },
  findById(id) {
    return Service.findById(id);
  },
  findBySlug(slug) {
    return Service.findOne({ slug });
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Service.find(query).sort(sort).skip(skip).limit(limit),
      Service.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Service.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Service.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Service.countDocuments(query);
  },
};
