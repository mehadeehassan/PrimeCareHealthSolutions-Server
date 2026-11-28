import mongoose from 'mongoose';
import { CONTENT_STATUSES, WEEK_DAYS } from '../Config/Constants.js';
import {
  imageSchema,
  localizedTextSchema,
  seoSchema,
} from './CommonSchemas.js';

const scheduleSchema = new mongoose.Schema(
  {
    day: { type: String, enum: WEEK_DAYS, required: true },
    startTime: { type: String, trim: true, default: '' },
    endTime: { type: String, trim: true, default: '' },
    room: { type: String, trim: true, default: '' },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: false },
);

const doctorSchema = new mongoose.Schema(
  {
    name: { type: localizedTextSchema, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    designation: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    qualification: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    specialization: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    biography: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    experienceYears: { type: Number, min: 0, max: 80, default: 0 },
    registrationNumber: { type: String, trim: true, default: '' },
    registrationCouncil: { type: String, trim: true, default: '' },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    visitingSchedule: { type: [scheduleSchema], default: [] },
    appointmentPhone: { type: String, trim: true, default: '' },
    whatsapp: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
    displayOrder: { type: Number, default: 0 },
    seo: { type: seoSchema, default: () => ({}) },
    createdBy: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

doctorSchema.index({ 'name.en': 1 });
doctorSchema.index({ 'name.bn': 1 });
doctorSchema.index({ department: 1, status: 1 });
doctorSchema.index({ status: 1, featured: -1, displayOrder: 1 });

export const Doctor = mongoose.models.Doctor || mongoose.model('Doctor', doctorSchema);
