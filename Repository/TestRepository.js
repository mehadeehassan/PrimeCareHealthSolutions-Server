import { Test } from '../Models/TestModel.js';
import { escapeRegex, searchFilter } from '../Common/Validate.js';

const categoryPopulate = [
  {
    path: 'category',
    select: 'name slug status departmentId',
    populate: { path: 'departmentId', select: 'name slug status' },
  },
  {
    path: 'categoryIds',
    select: 'name slug status departmentId',
    populate: { path: 'departmentId', select: 'name slug status' },
  },
  { path: 'departmentId', select: 'name slug status' },
];

const INTERNAL_QUALITY_FIELDS =
  '+dataQualityExemptions +reviewStatus +reviewReason +reviewedAt +reviewedBy';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.status) conditions.push({ status: filters.status });
  else if (filters.publicOnly) conditions.push({ status: 'published' });
  if (filters.category) conditions.push({ $or: [{ category: filters.category }, { categoryIds: filters.category }] });
  if (filters.department) conditions.push({ departmentId: filters.department });
  if (filters.specimen) {
    const specimen = { $regex: escapeRegex(filters.specimen), $options: 'i' };
    conditions.push({ $or: [{ specimenType: specimen }, { sampleType: specimen }] });
  }
  if (typeof filters.availability === 'boolean') conditions.push({ availability: filters.availability });
  else if (filters.publicOnly) conditions.push({ availability: { $ne: false } });
  if (typeof filters.featured === 'boolean') conditions.push({ featured: filters.featured });
  if (typeof filters.popular === 'boolean') conditions.push({ popular: filters.popular });

  if (typeof filters.minPrice === 'number' || typeof filters.maxPrice === 'number') {
    const price = {};
    if (typeof filters.minPrice === 'number') price.$gte = filters.minPrice;
    if (typeof filters.maxPrice === 'number') price.$lte = filters.maxPrice;
    conditions.push({ price });
  }

  const search = searchFilter(filters.search, [
    'name.en',
    'name.bn',
    'code', 'testCode', 'specimenType', 'sampleType',
    'keywords',
    'description.en',
  ]);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const TestRepository = {
  create(data) {
    return Test.create(data);
  },
  findById(id, { includeQuality = false } = {}) {
    const record = Test.findById(id);
    if (includeQuality) record.select(INTERNAL_QUALITY_FIELDS);
    return record.populate(categoryPopulate);
  },
  findBySlug(slug) {
    return Test.findOne({ slug }).populate(categoryPopulate);
  },
  async list(filters, { sort, skip, limit, includeQuality = false }) {
    const query = buildQuery(filters);
    const records = Test.find(query).populate(categoryPopulate).sort(sort).skip(skip).limit(limit);
    if (includeQuality) records.select(INTERNAL_QUALITY_FIELDS);
    const [items, total] = await Promise.all([
      records,
      Test.countDocuments(query),
    ]);
    return { items, total };
  },
  listForQuality(filters, sort) {
    const query = buildQuery(filters);
    return Test.find(query)
      .select(INTERNAL_QUALITY_FIELDS)
      .populate(categoryPopulate)
      .sort(sort);
  },
  qualitySnapshot() {
    return Test.find({})
      .select(INTERNAL_QUALITY_FIELDS)
      .populate(categoryPopulate)
      .lean();
  },
  updateById(id, data) {
    return Test.findByIdAndUpdate(id, data, {
      returnDocument: 'after',
      runValidators: true,
    })
      .select(INTERNAL_QUALITY_FIELDS)
      .populate(categoryPopulate);
  },
  deleteById(id) {
    return Test.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Test.countDocuments(query);
  },
  findByCode(code) {
    return Test.findOne({ $or: [{ code }, { testCode: code }] });
  },
  findByIds(ids) { return Test.find({ _id: { $in: ids } }).select('_id category categoryIds'); },
  reorder(ids) { return Promise.all(ids.map((id, displayOrder) => Test.updateOne({ _id: id }, { $set: { displayOrder } }))); },
};
