import mongoose from 'mongoose';
import { CONTENT_STATUSES } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema, seoSchema } from './CommonSchemas.js';

const serviceSchema = new mongoose.Schema(
  {
    title: { type: localizedTextSchema, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    icon: { type: String, trim: true, default: '' },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
    featured: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0 },
    seo: { type: seoSchema, default: () => ({}) },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

serviceSchema.index({ 'title.en': 1 });
serviceSchema.index({ status: 1, featured: -1, displayOrder: 1 });

export const Service = mongoose.models.Service || mongoose.model('Service', serviceSchema);
