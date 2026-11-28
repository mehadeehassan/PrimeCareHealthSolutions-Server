import { paginationMeta } from '../Common/Validate.js';
import { GalleryRepository } from '../Repository/GalleryRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const GalleryService = {
  async create(payload, actor) {
    return GalleryRepository.create({
      ...payload,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async list(filters) {
    const { items, total } = await GalleryRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await GalleryRepository.findById(id), 'Gallery image');
  },

  async update(id, payload, actor) {
    ensureFound(await GalleryRepository.findById(id), 'Gallery image');
    return GalleryRepository.updateById(id, { ...payload, updatedBy: actor.id });
  },

  async delete(id) {
    const item = ensureFound(await GalleryRepository.findById(id), 'Gallery image');
    await GalleryRepository.deleteById(id);
    return item;
  },
};
