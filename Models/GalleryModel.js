import mongoose from 'mongoose';
import { ACTIVE_STATUSES } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema } from './CommonSchemas.js';

const gallerySchema = new mongoose.Schema(
  {
    title: { type: localizedTextSchema, required: true },
    category: { type: String, trim: true, default: 'general' },
    image: { type: imageSchema, required: true },
    caption: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    displayOrder: { type: Number, default: 0 },
    status: { type: String, enum: ACTIVE_STATUSES, default: 'active' },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

gallerySchema.index({ status: 1, category: 1, displayOrder: 1 });

export const Gallery = mongoose.models.Gallery || mongoose.model('Gallery', gallerySchema);
