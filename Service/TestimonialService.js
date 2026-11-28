import { paginationMeta } from '../Common/Validate.js';
import { TestimonialRepository } from '../Repository/TestimonialRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const TestimonialService = {
  async create(payload, actor) {
    return TestimonialRepository.create({
      ...payload,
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
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
  },

  async update(id, payload, actor) {
    ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
    return TestimonialRepository.updateById(id, { ...payload, updatedBy: actor.id });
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
    ensureFound(await TestimonialRepository.findById(id), 'Testimonial');
    return TestimonialRepository.updateById(id, { isVisible, updatedBy: actor.id });
  },
};
