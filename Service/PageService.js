import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { Page } from '../Models/PageModel.js';
import { PageRepository } from '../Repository/PageRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const PageService = {
  async create(payload, actor) {
    const slug = payload.slug || (await createUniqueSlug(Page, payload.title?.en));
    if (payload.slug) {
      const exists = await PageRepository.findBySlug(payload.slug);
      if (exists) throw new AppError(409, 'A page with this slug already exists.');
    }
    return PageRepository.create({
      ...payload,
      slug,
      status: payload.status || 'draft',
      createdBy: actor.id,
      updatedBy: actor.id,
      publishedAt: payload.status === 'published' ? new Date() : null,
    });
  },

  async list(filters) {
    const { items, total } = await PageRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(id) {
    return ensureFound(await PageRepository.findById(id), 'Page');
  },

  async getPublicBySlug(slug) {
    const page = await PageRepository.findPublishedBySlug(slug);
    return ensureFound(page, 'Page');
  },

  async update(id, payload, actor) {
    const existing = ensureFound(await PageRepository.findById(id), 'Page');
    if (payload.slug && payload.slug !== existing.slug) {
      const duplicate = await PageRepository.findBySlug(payload.slug);
      if (duplicate) throw new AppError(409, 'A page with this slug already exists.');
    }
    const data = { ...payload, updatedBy: actor.id };
    if (payload.status === 'published' && existing.status !== 'published') {
      data.publishedAt = new Date();
    }
    return PageRepository.updateById(id, data);
  },

  async delete(id) {
    const page = ensureFound(await PageRepository.findById(id), 'Page');
    await PageRepository.deleteById(id);
    return page;
  },

  async setStatus(id, status, actor) {
    const existing = ensureFound(await PageRepository.findById(id), 'Page');
    const data = { status, updatedBy: actor.id };
    if (status === 'published' && !existing.publishedAt) data.publishedAt = new Date();
    return PageRepository.updateById(id, data);
  },
};
