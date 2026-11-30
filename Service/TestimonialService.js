import { paginationMeta } from '../Common/Validate.js';
import { TestimonialRepository } from '../Repository/TestimonialRepository.js';
import { ensureFound } from './ActivityLogService.js';
import { AppError } from '../Utils/AppError.js';

function plainRecord(record) {
  const value = record?.toObject ? record.toObject() : record;
  if (!value) return value;
  return {
    ...value,
    id: String(value._id || value.id),
    status: value.status || 'pending',
    source: value.source || 'admin',
    publicationConsent: value.publicationConsent === true,
  };
}

function publicRecord(record) {
  return {
    id: String(record._id),
    name: record.name,
    designation: record.designation,
    message: record.message,
    rating: record.rating,
    image: record.image,
    displayOrder: record.displayOrder,
    createdAt: record.createdAt,
  };
}

export const TestimonialService = {
  async stats() {
    return TestimonialRepository.stats();
  },

  async create(payload, actor) {
    const submittedAt = new Date();
    return TestimonialRepository.create({
      ...payload,
      source: 'admin',
      status: 'pending',
      // The create validator requires an explicit patient-consent
      // confirmation; never infer consent for an admin-authored record.
      publicationConsent: payload.publicationConsent === true,
      consentedAt: payload.publicationConsent === true ? submittedAt : null,
      submittedAt,
      isVisible: false,
      publishedAt: null,
      reviewedAt: null,
      reviewedBy: '',
      rejectionReason: '',
      moderationNotes: '',
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async list(filters) {
    const { items, total } = await TestimonialRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return {
      items: items.map(plainRecord),
      pagination: paginationMeta(total, filters.page, filters.limit),
    };
  },

  async listPublic(filters) {
    const { items, total } = await TestimonialRepository.publicList(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return {
      items: items.map(publicRecord),
      pagination: paginationMeta(total, filters.page, filters.limit),
    };
  },

  async submitPublic(payload) {
    const submittedAt = new Date();
    const duplicate = await TestimonialRepository.findRecentPatientDuplicate({
      name: payload.name,
      rating: payload.rating,
      message: payload.message,
      locale: payload.locale,
      submittedAfter: new Date(submittedAt.getTime() - 10 * 60 * 1000),
    });
    if (duplicate) throw new AppError(409, 'A similar review was recently submitted.');

    const localizedMessage = { en: '', bn: '' };
    localizedMessage[payload.locale] = payload.message;
    return TestimonialRepository.create({
      name: payload.name,
      ...(payload.email ? { email: payload.email } : {}),
      designation: { en: '', bn: '' },
      message: localizedMessage,
      rating: payload.rating,
      publicationConsent: true,
      consentedAt: submittedAt,
      status: 'pending',
      source: 'patient',
      submittedAt,
      reviewedAt: null,
      reviewedBy: '',
      rejectionReason: '',
      publishedAt: null,
      isVisible: false,
      image: { url: '', publicId: '' },
      displayOrder: 0,
      createdBy: '',
      updatedBy: '',
    });
  },

  async get(id) {
    return ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
  },

  async update(id, payload, actor) {
    ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
    await TestimonialRepository.updateById(id, { ...payload, updatedBy: actor.id });
    return TestimonialRepository.findById(id);
  },

  async moderate(id, changes, actor) {
    const current = ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
    const update = { updatedBy: actor.id };

    if (Object.hasOwn(changes, 'status')) {
      if (!current.publicationConsent && changes.status === 'approved') {
        throw new AppError(409, 'Publication consent is required before approval.');
      }
      const currentStatus = current.status || 'pending';
      if (changes.status !== currentStatus) {
        update.status = changes.status;
        update.isVisible = false;
        update.publishedAt = null;
        update.reviewedAt = changes.status === 'pending' ? null : new Date();
        update.reviewedBy = changes.status === 'pending' ? '' : actor.id;
      }
      update.rejectionReason = changes.status === 'rejected' ? changes.rejectionReason : '';
    } else if (Object.hasOwn(changes, 'isVisible')) {
      if (changes.isVisible && current.status !== 'approved') {
        throw new AppError(409, 'Only approved testimonials can be published.');
      }
      if (changes.isVisible && !current.publicationConsent) {
        throw new AppError(409, 'Publication consent is required before publishing.');
      }
      update.isVisible = changes.isVisible;
      update.publishedAt = changes.isVisible ? current.publishedAt || new Date() : null;
    }

    await TestimonialRepository.updateById(id, update);
    return TestimonialRepository.findById(id);
  },

  async saveNotes(id, moderationNotes, actor) {
    ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
    await TestimonialRepository.updateById(id, {
      moderationNotes,
      updatedBy: actor.id,
    });
    return TestimonialRepository.findById(id);
  },

  async delete(id) {
    const testimonial = ensureFound(
      await TestimonialRepository.findById(id),
      'Testimonial',
    );
    await TestimonialRepository.deleteById(id);
    return testimonial;
  },

  async setVisibility(id, isVisible, actor) {
    return TestimonialService.moderate(id, { isVisible }, actor);
  },
};
