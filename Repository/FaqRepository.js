import { Faq } from '../Models/FaqModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'published' });
  if (filters.category) conditions.push({ category: filters.category });

  const search = searchFilter(filters.search, [
    'question.en',
    'question.bn',
    'answer.en',
    'answer.bn',
  ]);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const FaqRepository = {
  create(data) {
    return Faq.create(data);
  },
  findById(id) {
    return Faq.findById(id);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Faq.find(query).sort(sort).skip(skip).limit(limit),
      Faq.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Faq.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Faq.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Faq.countDocuments(query);
  },
};
