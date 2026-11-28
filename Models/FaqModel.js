import mongoose from 'mongoose';
import { localizedTextSchema } from './CommonSchemas.js';

const faqSchema = new mongoose.Schema(
  {
    question: { type: localizedTextSchema, required: true },
    answer: { type: localizedTextSchema, required: true },
    category: { type: String, trim: true, default: 'general' },
    displayOrder: { type: Number, default: 0 },
    status: { type: String, enum: ['published', 'draft'], default: 'draft' },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

faqSchema.index({ 'question.en': 1 });
faqSchema.index({ status: 1, category: 1, displayOrder: 1 });

export const Faq = mongoose.models.Faq || mongoose.model('Faq', faqSchema);
