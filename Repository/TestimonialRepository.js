import { Testimonial } from '../Models/TestimonialModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (typeof filters.isVisible === 'boolean') conditions.push({ isVisible: filters.isVisible });
  else if (filters.publicOnly) conditions.push({ isVisible: true });

  const search = searchFilter(filters.search, ['name', 'message.en', 'message.bn']);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const TestimonialRepository = {
  create(data) {
    return Testimonial.create(data);
  },
  findById(id) {
    return Testimonial.findById(id);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Testimonial.find(query).sort(sort).skip(skip).limit(limit),
      Testimonial.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Testimonial.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Testimonial.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Testimonial.countDocuments(query);
  },
};
