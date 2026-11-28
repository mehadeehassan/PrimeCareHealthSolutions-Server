import { paginationMeta } from '../Common/Validate.js';
import { FaqRepository } from '../Repository/FaqRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const FaqService = {
  async create(payload, actor) {
    return FaqRepository.create({
      ...payload,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async list(filters) {
    const { items, total } = await FaqRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await FaqRepository.findById(id), 'FAQ');
  },

  async update(id, payload, actor) {
    ensureFound(await FaqRepository.findById(id), 'FAQ');
    return FaqRepository.updateById(id, { ...payload, updatedBy: actor.id });
  },

  async delete(id) {
    const faq = ensureFound(await FaqRepository.findById(id), 'FAQ');
    await FaqRepository.deleteById(id);
    return faq;
  },

  async setStatus(id, status, actor) {
    ensureFound(await FaqRepository.findById(id), 'FAQ');
    return FaqRepository.updateById(id, { status, updatedBy: actor.id });
  },
};
