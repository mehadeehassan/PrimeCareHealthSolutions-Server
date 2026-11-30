import mongoose from 'mongoose';
import { imageSchema, localizedTextSchema } from './CommonSchemas.js';

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, select: false },
    designation: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    message: { type: localizedTextSchema, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    publicationConsent: { type: Boolean, default: false },
    consentedAt: { type: Date, default: null },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    source: { type: String, enum: ['patient', 'admin'], default: 'admin', index: true },
    submittedAt: { type: Date, default: Date.now, index: true },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: String, trim: true, default: '' },
    rejectionReason: { type: String, trim: true, maxlength: 1000, default: '', select: false },
    moderationNotes: { type: String, trim: true, maxlength: 2000, default: '', select: false },
    publishedAt: { type: Date, default: null },
    isVisible: { type: Boolean, default: false, index: true },
    displayOrder: { type: Number, default: 0 },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

testimonialSchema.index({ status: 1, isVisible: 1, displayOrder: 1, submittedAt: -1 });

export const Testimonial =
  mongoose.models.Testimonial || mongoose.model('Testimonial', testimonialSchema);
