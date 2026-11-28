import { Doctor } from '../Models/DoctorModel.js';
import { searchFilter } from '../Common/Validate.js';

const departmentPopulate = { path: 'department', select: 'name slug status' };

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'published' });
  if (filters.department) conditions.push({ department: filters.department });
  if (typeof filters.featured === 'boolean') conditions.push({ featured: filters.featured });

  const search = searchFilter(filters.search, [
    'name.en',
    'name.bn',
    'specialization.en',
    'specialization.bn',
    'qualification.en',
    'qualification.bn',
  ]);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const DoctorRepository = {
  create(data) {
    return Doctor.create(data);
  },
  findById(id) {
    return Doctor.findById(id).populate(departmentPopulate);
  },
  findBySlug(slug) {
    return Doctor.findOne({ slug }).populate(departmentPopulate);
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Doctor.find(query).populate(departmentPopulate).sort(sort).skip(skip).limit(limit),
      Doctor.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Doctor.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }).populate(
      departmentPopulate,
    );
  },
  deleteById(id) {
    return Doctor.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Doctor.countDocuments(query);
  },
  existsBySlug(slug, excludeId = null) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    return Doctor.exists(query);
  },
};
