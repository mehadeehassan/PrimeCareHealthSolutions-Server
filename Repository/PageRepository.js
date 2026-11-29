import { Page } from '../Models/PageModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'published' });
  if (filters.type) conditions.push({ type: filters.type });

  const search = searchFilter(filters.search, ['title.en', 'title.bn', 'content.en', 'slug']);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const PageRepository = {
  create(data) {
    return Page.create(data);
  },
  findById(id) {
    return Page.findById(id);
  },
  findPublishedBySlug(slug) {
    return Page.findOne({ slug, status: 'published' });
  },
  findBySlug(slug) {
    return Page.findOne({ slug });
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const itemsQuery = Page.find(query).sort(sort).skip(skip).limit(limit);
    if (filters.publicOnly) itemsQuery.select('-createdBy -updatedBy');
    const [items, total] = await Promise.all([
      itemsQuery,
      Page.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Page.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Page.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Page.countDocuments(query);
  },
};
