import mongoose from 'mongoose';
import { ACTIVE_STATUSES } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema } from './CommonSchemas.js';

const departmentSchema = new mongoose.Schema(
  {
    name: { type: localizedTextSchema, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, trim: true, uppercase: true, sparse: true, unique: true },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    icon: { type: String, trim: true, default: '' },
    status: { type: String, enum: ACTIVE_STATUSES, default: 'active' },
    displayOrder: { type: Number, default: 0 },
    featured: { type: Boolean, default: false },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

departmentSchema.index({ 'name.en': 1 });
departmentSchema.index({ status: 1, displayOrder: 1 });
departmentSchema.index({ featured: -1, displayOrder: 1 });

export const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);
