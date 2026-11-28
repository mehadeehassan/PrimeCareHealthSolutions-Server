import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { TestCategory } from '../Models/TestCategoryModel.js';
import { TestCategoryRepository } from '../Repository/TestCategoryRepository.js';
import { TestRepository } from '../Repository/TestRepository.js';
import { DepartmentRepository } from '../Repository/DepartmentRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const TestCategoryService = {
  async create(payload, actor) {
    if (payload.code && await TestCategoryRepository.findByCode(payload.code)) throw new AppError(409, 'A test category with this code already exists.');
    if (payload.departmentId && !await DepartmentRepository.findById(payload.departmentId)) throw new AppError(400, 'The selected department does not exist.');
    if (payload.name?.en && await TestCategoryRepository.findByNameInDepartment(payload.name.en, payload.departmentId ?? null)) throw new AppError(409, 'A category with this name already exists in this department.');
    const slug =
      payload.slug || (await createUniqueSlug(TestCategory, payload.name?.en));
    if (payload.slug) {
      const exists = await TestCategoryRepository.findBySlug(payload.slug);
      if (exists) throw new AppError(409, 'A test category with this slug already exists.');
    }
    return TestCategoryRepository.create({
      ...payload,
      slug,
      createdBy: actor.id,
      updatedBy: actor.id,
    });
  },

  async list(filters) {
    const { items, total } = await TestCategoryRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(identifier, publicOnly = false) {
    const category = mongoose.isValidObjectId(identifier)
      ? await TestCategoryRepository.findById(identifier)
      : await TestCategoryRepository.findBySlug(identifier);
    ensureFound(category, 'Test category');
    if (publicOnly && category.status !== 'active') {
      throw new AppError(404, 'Test category not found.');
    }
    return category;
  },

  async update(id, payload, actor) {
    const existing = ensureFound(
      await TestCategoryRepository.findById(id),
      'Test category',
    );
    const departmentId = payload.departmentId ?? existing.departmentId;
    if (departmentId && !await DepartmentRepository.findById(departmentId)) throw new AppError(400, 'The selected department does not exist.');
    if (payload.slug && payload.slug !== existing.slug) {
      const duplicate = await TestCategoryRepository.findBySlug(payload.slug);
      if (duplicate) throw new AppError(409, 'A test category with this slug already exists.');
    }
    if (payload.code && payload.code !== existing.code && await TestCategoryRepository.findByCode(payload.code)) throw new AppError(409, 'A test category with this code already exists.');
    const nameEn = payload.name?.en ?? existing.name?.en;
    const dept = payload.departmentId ?? existing.departmentId;
    if (nameEn && await TestCategoryRepository.findByNameInDepartment(nameEn, dept ?? null, id)) throw new AppError(409, 'A category with this name already exists in this department.');
    return TestCategoryRepository.updateById(id, { ...payload, updatedBy: actor.id });
  },

  async delete(id) {
    const category = ensureFound(
      await TestCategoryRepository.findById(id),
      'Test category',
    );
    const testCount = await TestRepository.count({ $or: [{ category: id }, { categoryIds: id }] });
    if (testCount > 0) {
      throw new AppError(409, 'This category has tests. Move them before deleting it.');
    }
    await TestCategoryRepository.deleteById(id);
    return category;
  },
  async reorder(ids, departmentId) {
    const categories = await TestCategoryRepository.findByIds(ids);
    if (categories.length !== new Set(ids).size) throw new AppError(400, 'Reorder list contains missing or duplicate categories.');
    if (departmentId && categories.some((category) => category.departmentId && String(category.departmentId) !== String(departmentId))) throw new AppError(400, 'Categories must belong to the selected department.');
    await TestCategoryRepository.reorder(ids);
    return { reordered: ids.length };
  },
};
