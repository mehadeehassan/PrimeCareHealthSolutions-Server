import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { Department } from '../Models/DepartmentModel.js';
import { DepartmentRepository } from '../Repository/DepartmentRepository.js';
import { DoctorRepository } from '../Repository/DoctorRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const DepartmentService = {
  async create(payload, actor) {
    if (payload.code && await DepartmentRepository.findByCode(payload.code)) throw new AppError(409, 'A department with this code already exists.');
    const slug = payload.slug || (await createUniqueSlug(Department, payload.name?.en));
    if (payload.slug) {
      const exists = await DepartmentRepository.findBySlug(payload.slug);
      if (exists) throw new AppError(409, 'A department with this slug already exists.');
    }
    return DepartmentRepository.create({
      ...payload,
      slug,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async list(filters) {
    const { items, total } = await DepartmentRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(identifier, publicOnly = false) {
    const department = mongoose.isValidObjectId(identifier)
      ? await DepartmentRepository.findById(identifier)
      : await DepartmentRepository.findBySlug(identifier);
    ensureFound(department, 'Department');
    if (publicOnly && department.status !== 'active') {
      throw new AppError(404, 'Department not found.');
    }
    return department;
  },

  async update(id, payload, actor) {
    const existing = ensureFound(await DepartmentRepository.findById(id), 'Department');
    if (payload.code && payload.code !== existing.code && await DepartmentRepository.findByCode(payload.code)) throw new AppError(409, 'A department with this code already exists.');
    if (payload.slug && payload.slug !== existing.slug) {
      const duplicate = await DepartmentRepository.findBySlug(payload.slug);
      if (duplicate) throw new AppError(409, 'A department with this slug already exists.');
    }
    return DepartmentRepository.updateById(id, { ...payload, updatedBy: actor.id });
  },

  async delete(id) {
    const department = ensureFound(await DepartmentRepository.findById(id), 'Department');
    const doctorCount = await DoctorRepository.count({ department: id });
    const [categoryCount, testCount] = await Promise.all([
      (await import('../Models/TestCategoryModel.js')).TestCategory.countDocuments({ departmentId: id }),
      (await import('../Models/TestModel.js')).Test.countDocuments({ departmentId: id }),
    ]);
    if (doctorCount + categoryCount + testCount > 0) {
      throw new AppError(409, 'This department has linked doctors, categories, or tests. Deactivate it or move those records before deleting.');
    }
    await DepartmentRepository.deleteById(id);
    return department;
  },
  async reorder(ids) {
    const items = await DepartmentRepository.findByIds(ids);
    if (items.length !== new Set(ids).size) throw new AppError(400, 'Reorder list contains missing or duplicate departments.');
    await DepartmentRepository.reorder(ids);
    return { reordered: ids.length };
  },
};
