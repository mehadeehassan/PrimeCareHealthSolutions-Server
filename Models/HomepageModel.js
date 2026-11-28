import mongoose from 'mongoose';
import { CONTENT_STATUSES } from '../Config/Constants.js';
import { imageSchema, localizedTextSchema, seoSchema } from './CommonSchemas.js';

const featureSchema = new mongoose.Schema(
  {
    title: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    icon: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const heroSchema = new mongoose.Schema(
  {
    title: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    subtitle: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    imageAlt: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    ctaLabel: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    ctaLink: { type: String, trim: true, default: '' },
    secondaryCtaLabel: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    secondaryCtaLink: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const doctorHeroSlideSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    enabled: { type: Boolean, default: true },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { timestamps: false },
);

const navigationItemSchema = new mongoose.Schema(
  {
    label: { type: localizedTextSchema, required: true },
    href: { type: String, trim: true, required: true },
    enabled: { type: Boolean, default: true },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { timestamps: false, _id: false },
);

const healthPackageSchema = new mongoose.Schema(
  {
    slug: { type: String, trim: true, lowercase: true, required: true },
    name: { type: localizedTextSchema, required: true },
    audience: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    description: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    details: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    tests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Test' }],
    price: { type: Number, min: 0, required: true, default: 0 },
    discountPrice: { type: Number, min: 0, default: null },
    status: { type: String, enum: CONTENT_STATUSES, default: 'draft' },
    displayOrder: { type: Number, min: 0, default: 0 },
  },
  { _id: true },
);

const aboutSchema = new mongoose.Schema(
  {
    overview: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    mission: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    vision: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
    image: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
    imageAlt: { type: localizedTextSchema, default: () => ({ en: '', bn: '' }) },
  },
  { _id: false },
);

const homepageSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: 'homepage' },
    hero: { type: heroSchema, default: () => ({}) },
    about: { type: aboutSchema, default: () => ({}) },
    seo: { type: seoSchema, default: () => ({}) },
    featuredDoctors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }],
    doctorHeroSlides: { type: [doctorHeroSlideSchema], default: [] },
    navigation: { type: [navigationItemSchema], default: [] },
    featuredTests: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Test' }],
    services: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    whyChooseUs: { type: [featureSchema], default: [] },
    facilities: { type: [featureSchema], default: [] },
    gallery: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Gallery' }],
    testimonials: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Testimonial' }],
    faqs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Faq' }],
    healthPackages: { type: [healthPackageSchema], default: [] },
    sectionOrder: { type: [String], default: [] },
    status: { type: String, enum: CONTENT_STATUSES, default: 'published' },
    updatedBy: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false },
);

export const Homepage =
  mongoose.models.Homepage || mongoose.model('Homepage', homepageSchema);
