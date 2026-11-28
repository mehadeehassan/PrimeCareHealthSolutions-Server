import { AppError } from '../Utils/AppError.js';
import { HomepageRepository } from '../Repository/HomepageRepository.js';
import { Doctor } from '../Models/DoctorModel.js';
import { Test } from '../Models/TestModel.js';
import { Service } from '../Models/ServiceModel.js';
import { Gallery } from '../Models/GalleryModel.js';
import { Testimonial } from '../Models/TestimonialModel.js';
import { Faq } from '../Models/FaqModel.js';

const DEFAULT_HOMEPAGE = {
  hero: {
    title: { en: 'PrimeCare Health Solutions', bn: 'প্রাইমকেয়ার হেলথ সলিউশনস' },
    subtitle: { en: 'Diagnostic care you can trust', bn: 'বিশ্বস্ত ডায়াগনস্টিক সেবা' },
    description: {
      en: 'Accurate diagnostics and caring service in the heart of Feni.',
      bn: 'ফেনীর প্রাণকেন্দ্রে নির্ভুল ডায়াগনস্টিক ও যত্নশীল সেবা।',
    },
    image: { url: '', publicId: '' },
    imageAlt: { en: 'Medical laboratory professional examining a specimen under a microscope.', bn: 'মাইক্রোস্কোপে নমুনা পরীক্ষা করছেন একজন ল্যাব পেশাজীবী।' },
    ctaLabel: { en: 'Contact us', bn: 'যোগাযোগ করুন' },
    ctaLink: '/contact',
    secondaryCtaLabel: { en: 'Explore diagnostic tests', bn: 'ডায়াগনস্টিক টেস্ট দেখুন' },
    secondaryCtaLink: '/tests',
  },
  about: { overview: { en: '', bn: '' }, mission: { en: '', bn: '' }, vision: { en: '', bn: '' }, image: { url: '', publicId: '' } },
  seo: { metaTitle: { en: '', bn: '' }, metaDescription: { en: '', bn: '' }, keywords: [], ogImage: { url: '', publicId: '' } },
  featuredDoctors: [],
    doctorHeroSlides: [],
  featuredTests: [],
  services: [],
  whyChooseUs: [],
  facilities: [],
  gallery: [],
  testimonials: [],
  faqs: [],
  healthPackages: [],
  sectionOrder: [
    'hero',
    'featuredDoctors',
    'featuredTests',
    'departments',
    'services',
    'healthPackages',
    'about',
    'whyChooseUs',
    'facilities',
    'gallery',
    'testimonials',
    'faq',
  ],
};

const referenceFields = [
  { field: 'featuredDoctors', model: Doctor, label: 'featured doctors' },
  { field: 'featuredTests', model: Test, label: 'featured tests' },
  { field: 'services', model: Service, label: 'services' },
  { field: 'gallery', model: Gallery, label: 'gallery images' },
  { field: 'testimonials', model: Testimonial, label: 'testimonials' },
  { field: 'faqs', model: Faq, label: 'FAQs' },
];

export const HomepageService = {
  async getOrCreate() {
    const existing = await HomepageRepository.find(false);
    if (existing) return existing;
    try {
      return await HomepageRepository.createDefault(DEFAULT_HOMEPAGE);
    } catch (error) {
      // Another request may have created the singleton at the same time.
      if (error?.code === 11000) return HomepageRepository.find(false);
      throw error;
    }
  },

  async getAdmin() {
    return HomepageService.getOrCreate();
  },

  async getPublic() {
    const homepage = await HomepageService.getOrCreate();
    if (homepage.status !== 'published') {
      throw new AppError(404, 'Homepage not found.');
    }
    const published = await HomepageRepository.find(true);
    if (!published) throw new AppError(404, 'Homepage not found.');
    published.healthPackages = (published.healthPackages ?? []).filter((item) => item.status === 'published');
    published.doctorHeroSlides = (published.doctorHeroSlides ?? []).filter((slide) => slide.enabled && slide.doctor);
    return published;
  },

  async update(payload, actor) {
    await HomepageService.getOrCreate();

    for (const reference of referenceFields) {
      const ids = payload[reference.field];
      if (!Array.isArray(ids)) continue;
      const unique = [...new Set(ids)];
      const found = await reference.model.countDocuments({ _id: { $in: unique } });
      if (found !== unique.length) {
        throw new AppError(400, `One or more ${reference.label} do not exist.`);
      }
      payload[reference.field] = unique;
    }

    if (Array.isArray(payload.doctorHeroSlides)) {
      const ids = [...new Set(payload.doctorHeroSlides.map((slide) => slide.doctor))];
      const found = await Doctor.countDocuments({ _id: { $in: ids } });
      if (found !== ids.length) throw new AppError(400, 'One or more doctor hero slides reference a doctor that does not exist.');
    }

    if (Array.isArray(payload.healthPackages)) {
      const packageSlugs = new Set();
      for (const item of payload.healthPackages) {
        if (packageSlugs.has(item.slug)) throw new AppError(400, 'Health package slugs must be unique.');
        packageSlugs.add(item.slug);
        const ids = [...new Set(item.tests ?? [])];
        const found = await Test.countDocuments({ _id: { $in: ids } });
        if (found !== ids.length) throw new AppError(400, `Health package "${item.slug}" references a test that does not exist.`);
        if (item.status === 'published') {
          const published = await Test.countDocuments({ _id: { $in: ids }, status: 'published' });
          if (published !== ids.length) throw new AppError(400, `Published health package "${item.slug}" may include only published tests.`);
        }
        item.tests = ids;
      }
    }

    await HomepageRepository.update({ ...payload, updatedBy: actor.id });
    return HomepageRepository.findPopulated();
  },
};
