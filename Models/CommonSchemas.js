// Reusable Mongoose sub-schemas shared by several models.
import mongoose from 'mongoose';

export const localizedTextSchema = new mongoose.Schema(
  {
    en: { type: String, trim: true, default: '' },
    bn: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

export const imageSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, default: '' },
    publicId: { type: String, trim: true, default: '' },
    altText: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    originalFilename: { type: String, trim: true, default: '' },
    resourceType: { type: String, enum: ['image'], default: 'image' },
    width: { type: Number, min: 1, default: null },
    height: { type: Number, min: 1, default: null },
    format: { type: String, trim: true, default: '' },
    bytes: { type: Number, min: 0, default: null },
  },
  { _id: false },
);

export const seoSchema = new mongoose.Schema(
  {
    metaTitle: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    metaDescription: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    keywords: { type: [String], default: [] },
    ogImage: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
  },
  { _id: false },
);
