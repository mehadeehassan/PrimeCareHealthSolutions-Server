import mongoose from 'mongoose';
import { CONTENT_STATUSES, PAGE_TYPES } from '../Config/Constants.js';
import { localizedTextSchema, seoSchema } from './CommonSchemas.js';

const pageSchema = new mongoose.Schema(
  {
    title: { type: localizedTextSchema, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: { type: String, enum: PAGE_TYPES, default: 'custom' },
    excerpt: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    content: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    seo: { type: seoSchema, default: () => ({}) },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    displayOrder: { type: Number, default: 0 },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

pageSchema.index({ 'title.en': 1 });
pageSchema.index({ status: 1, type: 1, displayOrder: 1 });

export const Page = mongoose.models.Page || mongoose.model('Page', pageSchema);
