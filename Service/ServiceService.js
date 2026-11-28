import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { Service } from '../Models/ServiceModel.js';
import { ServiceRepository } from '../Repository/ServiceRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const ServiceService = {
  async create(payload, actor) {
    const slug = payload.slug || (await createUniqueSlug(Service, payload.title?.en));
    if (payload.slug) {
      const exists = await ServiceRepository.findBySlug(payload.slug);
      if (exists) throw new AppError(409, 'A service with this slug already exists.');
    }
    return ServiceRepository.create({
      ...payload,
      slug,
      status: payload.status || 'draft',
      createdBy: actor.id,
      updatedBy: actor.id,
      publishedAt: payload.status === 'published' ? new Date() : null,
    });
  },

  async list(filters) {
    const { items, total } = await ServiceRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(identifier, publicOnly = false) {
    const service = mongoose.isValidObjectId(identifier)
      ? await ServiceRepository.findById(identifier)
      : await ServiceRepository.findBySlug(identifier);
    ensureFound(service, 'Service');
    if (publicOnly && service.status !== 'published') {
      throw new AppError(404, 'Service not found.');
    }
    return service;
  },

  async update(id, payload, actor) {
    const existing = ensureFound(await ServiceRepository.findById(id), 'Service');
    if (payload.slug && payload.slug !== existing.slug) {
      const duplicate = await ServiceRepository.findBySlug(payload.slug);
      if (duplicate) throw new AppError(409, 'A service with this slug already exists.');
    }
    const data = { ...payload, updatedBy: actor.id };
    if (payload.status === 'published' && existing.status !== 'published') {
      data.publishedAt = new Date();
    }
    return ServiceRepository.updateById(id, data);
  },

  async delete(id) {
    const service = ensureFound(await ServiceRepository.findById(id), 'Service');
    await ServiceRepository.deleteById(id);
    return service;
  },

  async setStatus(id, status, actor) {
    const existing = ensureFound(await ServiceRepository.findById(id), 'Service');
    const data = { status, updatedBy: actor.id };
    if (status === 'published' && !existing.publishedAt) data.publishedAt = new Date();
    return ServiceRepository.updateById(id, data);
  },

  async setFeatured(id, featured, actor) {
    ensureFound(await ServiceRepository.findById(id), 'Service');
    return ServiceRepository.updateById(id, { featured, updatedBy: actor.id });
  },
};
