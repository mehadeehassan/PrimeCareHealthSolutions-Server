import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { Doctor } from '../Models/DoctorModel.js';
import { DoctorRepository } from '../Repository/DoctorRepository.js';
import { DepartmentRepository } from '../Repository/DepartmentRepository.js';
import { ensureFound } from './ActivityLogService.js';

async function verifyDepartment(departmentId) {
  if (!departmentId) return;
  const department = await DepartmentRepository.findById(departmentId);
  if (!department) throw new AppError(400, 'The selected department does not exist.');
}

async function verifySlug(slug, excludeId = null) {
  const exists = await DoctorRepository.existsBySlug(slug, excludeId);
  if (exists) throw new AppError(409, 'A doctor with this slug already exists.');
}

export const DoctorService = {
  async create(payload, actor) {
    await verifyDepartment(payload.department);
    const slug = payload.slug || (await createUniqueSlug(Doctor, payload.name?.en));
    if (payload.slug) await verifySlug(payload.slug);

    return DoctorRepository.create({
      ...payload,
      slug,
      status: payload.status || 'draft',
      createdBy: actor.id,
      updatedBy: actor.id,
      publishedAt: payload.status === 'published' ? new Date() : null,
    });
  },

  async list(filters) {
    const { items, total } = await DoctorRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(identifier, publicOnly = false) {
    const doctor = mongoose.isValidObjectId(identifier)
      ? await DoctorRepository.findById(identifier)
      : await DoctorRepository.findBySlug(identifier);
    ensureFound(doctor, 'Doctor');
    if (publicOnly && doctor.status !== 'published') {
      throw new AppError(404, 'Doctor not found.');
    }
    return doctor;
  },

  async update(id, payload, actor) {
    const existing = ensureFound(await DoctorRepository.findById(id), 'Doctor');
    await verifyDepartment(payload.department);
    if (payload.slug && payload.slug !== existing.slug) {
      await verifySlug(payload.slug, id);
    }

    const data = { ...payload, updatedBy: actor.id };
    if (payload.status === 'published' && existing.status !== 'published') {
      data.publishedAt = new Date();
    }
    return DoctorRepository.updateById(id, data);
  },

  async delete(id) {
    const doctor = ensureFound(await DoctorRepository.findById(id), 'Doctor');
    await DoctorRepository.deleteById(id);
    return doctor;
  },

  async setStatus(id, status, actor) {
    const existing = ensureFound(await DoctorRepository.findById(id), 'Doctor');
    const data = { status, updatedBy: actor.id };
    if (status === 'published' && !existing.publishedAt) data.publishedAt = new Date();
    return DoctorRepository.updateById(id, data);
  },

  async setFeatured(id, featured, actor) {
    ensureFound(await DoctorRepository.findById(id), 'Doctor');
    return DoctorRepository.updateById(id, { featured, updatedBy: actor.id });
  },
};
