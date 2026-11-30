import { Testimonial } from '../Models/TestimonialModel.js';
import { searchFilter } from '../Common/Validate.js';

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.publicOnly) {
    conditions.push({ status: 'approved', isVisible: true, publicationConsent: true });
  } else {
    if (typeof filters.isVisible === 'boolean') conditions.push({ isVisible: filters.isVisible });
    if (filters.status === 'pending') {
      // Records created before moderation metadata existed must be explicitly
      // reviewed before they become public under the new consent workflow.
      conditions.push({ $or: [{ status: 'pending' }, { status: { $exists: false } }] });
    } else if (filters.status) {
      conditions.push({ status: filters.status });
    }
    if (Number.isInteger(filters.rating)) conditions.push({ rating: filters.rating });
    if (filters.from || filters.to) {
      const submittedAt = {};
      if (filters.from) submittedAt.$gte = filters.from;
      if (filters.to) submittedAt.$lte = filters.to;
      conditions.push({ submittedAt });
    }
  }

  const search = searchFilter(filters.search, ['name', 'message.en', 'message.bn']);
  if (search) conditions.push(search);

  return conditions.length ? { $and: conditions } : {};
}

export const TestimonialRepository = {
  create(data) {
    return Testimonial.create(data);
  },
  findById(id) {
    return Testimonial.findById(id).select('+email +rejectionReason +moderationNotes');
  },
  async list(filters, { sort, skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      Testimonial.find(query)
        .select('+email +rejectionReason +moderationNotes')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Testimonial.countDocuments(query),
    ]);
    return { items, total };
  },
  updateById(id, data) {
    return Testimonial.findByIdAndUpdate(id, data, {
      returnDocument: 'after',
      runValidators: true,
    }).select('+email +rejectionReason +moderationNotes');
  },
  deleteById(id) {
    return Testimonial.findByIdAndDelete(id);
  },
  count(query = {}) {
    return Testimonial.countDocuments(query);
  },
  async publicList(filters, { sort, skip, limit }) {
    const query = buildQuery({ ...filters, publicOnly: true });
    const [items, total] = await Promise.all([
      Testimonial.find(query)
        .select('name designation message rating image displayOrder createdAt')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Testimonial.countDocuments(query),
    ]);
    return { items, total };
  },
  findRecentPatientDuplicate({ name, rating, message, locale, submittedAfter }) {
    return Testimonial.exists({
      source: 'patient',
      name,
      rating,
      [`message.${locale}`]: message,
      submittedAt: { $gte: submittedAfter },
    });
  },
  async stats() {
    const [total, pending, approved, rejected, published] = await Promise.all([
      Testimonial.countDocuments({}),
      Testimonial.countDocuments({ $or: [{ status: 'pending' }, { status: { $exists: false } }] }),
      Testimonial.countDocuments({ status: 'approved' }),
      Testimonial.countDocuments({ status: 'rejected' }),
      Testimonial.countDocuments({ status: 'approved', isVisible: true, publicationConsent: true }),
    ]);
    return { total, pending, approved, rejected, published };
  },
};
