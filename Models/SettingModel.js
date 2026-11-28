import mongoose from 'mongoose';
import { WEEK_DAYS } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema } from './CommonSchemas.js';

const openingHourSchema = new mongoose.Schema(
  {
    day: { type: String, enum: WEEK_DAYS, required: true },
    open: { type: String, trim: true, default: '' },
    close: { type: String, trim: true, default: '' },
    closed: { type: Boolean, default: false },
  },
  { _id: false },
);

const socialLinksSchema = new mongoose.Schema(
  {
    facebook: { type: String, trim: true, default: '' },
    instagram: { type: String, trim: true, default: '' },
    youtube: { type: String, trim: true, default: '' },
    linkedin: { type: String, trim: true, default: '' },
    x: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'settings' },
    centerName: { type: String, trim: true, default: 'PrimeCare Health Solutions' },
    address: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    phone: { type: String, trim: true, default: '' },
    whatsapp: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    openingHours: { type: [openingHourSchema], default: [] },
    socialLinks: { type: socialLinksSchema, default: () => ({}) },
    logo: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    favicon: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    defaultLanguage: { type: String, enum: ['en', 'bn'], default: 'en' },
    testCatalogDefaultSort: { type: String, enum: ['recommended', 'name-asc', 'price-asc', 'price-desc', 'popular', 'newest', 'fastest-report'], default: 'recommended' },
    currency: { type: String, trim: true, uppercase: true, default: 'BDT' },
    mapLink: { type: String, trim: true, default: '' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

export const Setting = mongoose.models.Setting || mongoose.model('Setting', settingSchema);
