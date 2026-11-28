import mongoose from 'mongoose';
import { imageSchema, localizedTextSchema } from './CommonSchemas.js';

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    designation: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    message: { type: localizedTextSchema, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    isVisible: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

testimonialSchema.index({ isVisible: 1, displayOrder: 1 });

export const Testimonial =
  mongoose.models.Testimonial || mongoose.model('Testimonial', testimonialSchema);
