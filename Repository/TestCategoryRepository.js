import { TestCategory } from '../Models/TestCategoryModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'active' });

  const search = searchFilter(filters.search, ['name.en', 'name.bn', 'description.en']);
  if (filters.department) conditions.push({ departmentId: filters.department });
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const TestCategoryRepository = {
  create(data) {
    return TestCategory.create(data);
  },
  findById(id) {
    return TestCategory.findById(id);
  },
  findBySlug(slug) {
    return TestCategory.findOne({ slug });
  },
  findByCode(code) { return TestCategory.findOne({ code }); },
  findByNameInDepartment(name, departmentId, excludeId = null) {
    if (!name) return Promise.resolve(null);
    const query = { 'name.en': new RegExp(`^${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    if (departmentId) query.departmentId = departmentId; else query.departmentId = null;
    if (excludeId) query._id = { $ne: excludeId };
    return TestCategory.findOne(query);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      TestCategory.find(query).populate('departmentId', 'name slug status').sort(sort).skip(skip).limit(limit),
      TestCategory.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return TestCategory.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true });
  },
  deleteById(id) {
    return TestCategory.findByIdAndDelete(id);
  },
  count(query = {}) {
    return TestCategory.countDocuments(query);
  },
  findByIds(ids) { return TestCategory.find({ _id: { $in: ids } }).select('_id departmentId'); },
  reorder(ids) { return Promise.all(ids.map((id, displayOrder) => TestCategory.updateOne({ _id: id }, { $set: { displayOrder } }))); },
};
