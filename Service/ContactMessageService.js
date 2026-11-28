import { paginationMeta } from '../Common/Validate.js';
import { ContactMessageRepository } from '../Repository/ContactMessageRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const ContactMessageService = {
  create(payload, createdAt) {
    return ContactMessageRepository.create({
      ...payload,
      status: 'new',
      ...(createdAt instanceof Date ? { createdAt } : {}),
    });
  },

  async list(filters) {
    const { items, total } = await ContactMessageRepository.list(filters, {
      sort: { createdAt: -1, _id: -1 },
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await ContactMessageRepository.findById(id), 'Contact message');
  },

  async markRead(id) {
    ensureFound(await ContactMessageRepository.findById(id), 'Contact message');
    return ContactMessageRepository.updateById(id, {
      status: 'read',
      readAt: new Date(),
    });
  },

  async markResolved(id) {
    ensureFound(await ContactMessageRepository.findById(id), 'Contact message');
    return ContactMessageRepository.updateById(id, {
      status: 'resolved',
      resolvedAt: new Date(),
    });
  },

  async archive(id) {
    ensureFound(await ContactMessageRepository.findById(id), 'Contact message');
    return ContactMessageRepository.updateById(id, {
      status: 'archived',
      archivedAt: new Date(),
    });
  },

  async updateNotes(id, adminNotes) {
    ensureFound(await ContactMessageRepository.findById(id), 'Contact message');
    return ContactMessageRepository.updateById(id, { adminNotes });
  },

  async delete(id) {
    const message = ensureFound(
      await ContactMessageRepository.findById(id),
      'Contact message',
    );
    await ContactMessageRepository.deleteById(id);
    return message;
  },
};
