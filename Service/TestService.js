import mongoose from 'mongoose';
import { AppError } from '../Utils/AppError.js';
import { createUniqueSlug } from '../Utils/Slug.js';
import { paginationMeta } from '../Common/Validate.js';
import { Test } from '../Models/TestModel.js';
import { TestRepository } from '../Repository/TestRepository.js';
import { TestCategoryRepository } from '../Repository/TestCategoryRepository.js';
import { DepartmentRepository } from '../Repository/DepartmentRepository.js';
import { ensureFound } from './ActivityLogService.js';

async function verifyRelationships(payload, existing = {}) {
  const asId = (value) => value && typeof value === 'object' ? value.id || value._id : value;
  let departmentId = asId(payload.departmentId ?? existing.departmentId);
  const categoryIds = (payload.categoryIds ?? (payload.category !== undefined ? [payload.category].filter(Boolean) : (existing.categoryIds?.length ? existing.categoryIds : [existing.category].filter(Boolean)))).map(asId);
  if (departmentId && !await DepartmentRepository.findById(departmentId)) throw new AppError(400, 'The selected primary department does not exist.');
  if (categoryIds.length) {
    const categories = await TestCategoryRepository.findByIds(categoryIds);
    if (categories.length !== new Set(categoryIds.map(String)).size) throw new AppError(400, 'One or more selected categories do not exist.');
    if (!departmentId && categories.length === 1) departmentId = categories[0].departmentId ? String(categories[0].departmentId) : undefined;
    if (categories.some((category) => !category.departmentId)) throw new AppError(400, 'Every selected category must be assigned to a department.');
    if (departmentId && categories.some((category) => category.departmentId && String(category.departmentId) !== String(departmentId))) throw new AppError(400, 'Categories must belong to the selected primary department.');
  }
  if (!departmentId || categoryIds.length === 0) throw new AppError(400, 'A primary department and at least one category are required for every diagnostic test.');
  return { departmentId, categoryIds };
}

async function verifyCode(code, excludeId = null) {
  if (!code) return;
  const existing = await TestRepository.findByCode(code);
  if (existing && String(existing._id) !== String(excludeId || '')) {
    throw new AppError(409, 'A test with this code already exists.');
  }
}

function verifyDiscount(price, discountPrice) {
  if (discountPrice !== null && discountPrice !== undefined && discountPrice > price) {
    throw new AppError(400, 'Discount price cannot be greater than the regular price.');
  }
}

export const TestService = {
  async create(payload, actor) {
    const { departmentId, categoryIds } = await verifyRelationships(payload);
    await verifyCode(payload.testCode || payload.code);
    verifyDiscount(payload.price, payload.discountPrice);
    const slug = payload.slug || (await createUniqueSlug(Test, payload.name?.en));
    if (payload.slug) {
      const exists = await TestRepository.findBySlug(payload.slug);
      if (exists) throw new AppError(409, 'A test with this slug already exists.');
    }
    return TestRepository.create({
      ...payload,
      priceConfigured: payload.price !== undefined && payload.price !== null,
      reportTimeConfigured: payload.reportDeliveryMinutes !== undefined && payload.reportDeliveryMinutes !== null,
      departmentId,
      categoryIds,
      category: categoryIds[0] || payload.category || null,
      code: payload.testCode || payload.code,
      testCode: payload.testCode || payload.code,
      reportDeliveryTime: payload.reportDeliveryTime || payload.reportingTime || '',
      fastingDuration: payload.fastingDuration ?? payload.fastingHours ?? null,
      slug,
      status: payload.status || 'draft',
      createdBy: actor.id,
      updatedBy: actor.id,
      publishedAt: payload.status === 'published' ? new Date() : null,
    });
  },

  async list(filters) {
    const { items, total } = await TestRepository.list(filters, {
      sort: filters.sort,
      skip: filters.skip,
      limit: filters.limit,
    });
    return { items, pagination: paginationMeta(total, filters.page, filters.limit) };
  },

  async get(identifier, publicOnly = false) {
    const test = mongoose.isValidObjectId(identifier)
      ? await TestRepository.findById(identifier)
      : await TestRepository.findBySlug(identifier);
    ensureFound(test, 'Test');
    if (publicOnly && test.status !== 'published') {
      throw new AppError(404, 'Test not found.');
    }
    return test;
  },

  async update(id, payload, actor) {
    const existing = ensureFound(await TestRepository.findById(id), 'Test');
    const relationships = await verifyRelationships(payload, existing);
    await verifyCode(payload.testCode || payload.code, id);

    const finalPrice = payload.price !== undefined ? payload.price : existing.price;
    const finalDiscount =
      payload.discountPrice !== undefined ? payload.discountPrice : existing.discountPrice;
    verifyDiscount(finalPrice, finalDiscount);

    if (payload.slug && payload.slug !== existing.slug) {
      const duplicate = await TestRepository.findBySlug(payload.slug);
      if (duplicate) throw new AppError(409, 'A test with this slug already exists.');
    }

    const data = { ...payload, ...relationships, updatedBy: actor.id };
    if (payload.price !== undefined) data.priceConfigured = payload.price !== null;
    if (payload.reportDeliveryMinutes !== undefined) data.reportTimeConfigured = payload.reportDeliveryMinutes !== null;
    if (payload.categoryIds) data.category = payload.categoryIds[0] || null;
    if (payload.testCode) data.code = payload.testCode;
    if (payload.testCode || payload.code) data.testCode = payload.testCode || payload.code;
    if (payload.reportingTime) data.reportDeliveryTime = payload.reportingTime;
    if (payload.fastingHours !== undefined) data.fastingDuration = payload.fastingHours;
    if (payload.status === 'published' && existing.status !== 'published') {
      data.publishedAt = new Date();
    }
    return TestRepository.updateById(id, data);
  },

  async delete(id) {
    const test = ensureFound(await TestRepository.findById(id), 'Test');
    await TestRepository.deleteById(id);
    return test;
  },

  async setStatus(id, status, actor) {
    const existing = ensureFound(await TestRepository.findById(id), 'Test');
    const data = { status, updatedBy: actor.id };
    if (status === 'published' && !existing.publishedAt) data.publishedAt = new Date();
    return TestRepository.updateById(id, data);
  },

  async setFeatured(id, featured, actor) {
    ensureFound(await TestRepository.findById(id), 'Test');
    return TestRepository.updateById(id, { featured, updatedBy: actor.id });
  },

  async reorder(ids, categoryId) {
    const tests = await TestRepository.findByIds(ids);
    if (tests.length !== new Set(ids).size) throw new AppError(400, 'Reorder list contains missing or duplicate tests.');
    if (categoryId && tests.some((test) => ![...(test.categoryIds || []), test.category].filter(Boolean).some((id) => String(id) === String(categoryId)))) throw new AppError(400, 'Tests must belong to the selected category.');
    await TestRepository.reorder(ids);
    return { reordered: ids.length };
  },
};
