import { Gallery } from '../Models/GalleryModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'active' });
  if (filters.category) conditions.push({ category: filters.category });

  const search = searchFilter(filters.search, ['title.en', 'title.bn', 'caption.en']);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const GalleryRepository = {
  create(data) {
    return Gallery.create(data);
  },
  findById(id) {
    return Gallery.findById(id);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Gallery.find(query).sort(sort).skip(skip).limit(limit),
      Gallery.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Gallery.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Gallery.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Gallery.countDocuments(query);
  },
};
