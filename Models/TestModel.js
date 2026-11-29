import mongoose from 'mongoose';
import { CONTENT_STATUSES } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema, seoSchema } from './CommonSchemas.js';

const testSchema = new mongoose.Schema(
  {
    name: { type: localizedTextSchema, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Optional. Kept undefined (not '') so the sparse unique index only
    // applies to tests that actually have a code.
    code: { type: String, trim: true, uppercase: true },
    testCode: { type: String, trim: true, uppercase: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    categoryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TestCategory' }],
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TestCategory',
      default: null,
    },
    price: { type: Number, min: 0, default: null },
    priceConfigured: { type: Boolean, default: false },
    discountPrice: { type: Number, min: 0, default: null },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    preparation: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    shortDescription: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    preparationInstructions: { type: String, trim: true, default: '' },
    preparationInstructionsBn: { type: String, trim: true, default: '' },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    sampleType: { type: String, trim: true, default: '' },
    specimenType: { type: String, trim: true, default: '' },
    sampleRequirements: { type: String, trim: true, default: '' },
    reportingTime: { type: String, trim: true, default: '' },
    reportDeliveryTime: { type: String, trim: true, default: '' },
    reportDeliveryMinutes: { type: Number, min: 0, max: 525600, default: null },
    reportTimeConfigured: { type: Boolean, default: false },
    fastingDuration: { type: Number, min: 0, max: 72, default: null },
    fastingRequired: { type: Boolean, default: false },
    fastingHours: { type: Number, min: 0, max: 72, default: 0 },
    availability: { type: Boolean, default: true },
    popular: { type: Boolean, default: false },
    keywords: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
    displayOrder: { type: Number, default: 0 },
    dataQualityExemptions: {
      type: [
        {
          field: {
            type: String,
            enum: ['sampleRequirements', 'image'],
            required: true,
          },
          reason: { type: String, trim: true, maxlength: 500, required: true },
        },
      ],
      default: [],
      select: false,
    },
    reviewStatus: {
      type: String,
      enum: ['needs_review', 'reviewed'],
      select: false,
    },
    reviewReason: { type: String, trim: true, maxlength: 500, select: false },
    reviewedAt: { type: Date, select: false },
    reviewedBy: { type: String, trim: true, select: false },
    seo: { type: seoSchema, default: () => ({}) },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

testSchema.index({ 'name.en': 1 });
testSchema.index({ code: 1 }, { unique: true, sparse: true });
testSchema.index({ category: 1, status: 1 });
testSchema.index({ departmentId: 1, status: 1, displayOrder: 1 });
testSchema.index({ categoryIds: 1, status: 1, displayOrder: 1 });
testSchema.index({ status: 1, featured: -1, displayOrder: 1 });

export const Test = mongoose.models.Test || mongoose.model('Test', testSchema);
