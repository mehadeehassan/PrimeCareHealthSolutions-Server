import { Homepage } from '../Models/HomepageModel.js';

function publicMatch(status = 'published') {
  return { status };
}

function populateOptions(publicOnly) {
  return [
    {
      path: 'featuredDoctors',
      match: publicOnly ? publicMatch() : {},
      select: 'name slug designation qualification specialization biography experienceYears visitingSchedule image featured status displayOrder',
      populate: { path: 'department', select: 'name slug status' },
    },
    {
      path: 'doctorHeroSlides.doctor',
      match: publicOnly ? publicMatch() : {},
      select: 'name slug designation qualification specialization biography experienceYears visitingSchedule image featured status displayOrder',
      populate: { path: 'department', select: 'name slug status' },
    },
    {
      path: 'featuredTests',
      match: publicOnly ? publicMatch() : {},
      select: 'name slug code price discountPrice description preparation reportingTime image seo category featured status displayOrder',
      populate: { path: 'category', select: 'name slug' },
    },
    {
      path: 'services',
      match: publicOnly ? publicMatch() : {},
      select: 'title slug shortDescription image icon featured status displayOrder',
    },
    {
      path: 'gallery',
      match: publicOnly ? { status: 'active' } : {},
      select: 'title category image caption displayOrder status',
    },
    {
      path: 'testimonials',
      match: publicOnly
        ? { status: 'approved', isVisible: true, publicationConsent: true }
        : {},
      select: 'name designation message rating image isVisible displayOrder createdAt',
    },
    {
      path: 'faqs',
      match: publicOnly ? { status: 'published' } : {},
      select: 'question answer category displayOrder status',
    },
    {
      path: 'healthPackages.tests',
      match: publicOnly ? publicMatch() : {},
      select: 'name slug price discountPrice category status',
      populate: { path: 'category', select: 'name slug' },
    },
  ];
}

export const HomepageRepository = {
  hasTestReferences(id) {
    return Homepage.exists({
      $or: [{ featuredTests: id }, { 'healthPackages.tests': id }],
    });
  },
  find(publicOnly = false) {
    const query = { key: 'homepage' };
    if (publicOnly) query.status = 'published';
    return Homepage.findOne(query).populate(populateOptions(publicOnly));
  },
  createDefault(data) {
    return Homepage.create({ key: 'homepage', ...data });
  },
  update(data) {
    return Homepage.findOneAndUpdate(
      { key: 'homepage' },
      { $set: data },
      { returnDocument: 'after', upsert: true, runValidators: true },
    );
  },
  async findPopulated() {
    return Homepage.findOne({ key: 'homepage' }).populate(populateOptions(false));
  },
};
