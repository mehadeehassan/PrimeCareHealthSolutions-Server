import { Department } from '../Models/DepartmentModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'active' });

  const search = searchFilter(filters.search, ['name.en', 'name.bn', 'description.en']);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const DepartmentRepository = {
  create(data) {
    return Department.create(data);
  },
  findById(id) {
    return Department.findById(id);
  },
  findBySlug(slug) {
    return Department.findOne({ slug });
  },
  findByCode(code) { return Department.findOne({ code }); },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Department.find(query).sort(sort).skip(skip).limit(limit),
      Department.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Department.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return Department.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Department.countDocuments(query);
  },
  findByIds(ids) { return Department.find({ _id: { $in: ids } }).select('_id'); },
  reorder(ids) { return Promise.all(ids.map((id, displayOrder) => Department.updateOne({ _id: id }, { $set: { displayOrder } }))); },
};
