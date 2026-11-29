import { Department } from '../Models/DepartmentModel.js';
import { Doctor } from '../Models/DoctorModel.js';
import { Gallery } from '../Models/GalleryModel.js';
import { Homepage } from '../Models/HomepageModel.js';
import { Page } from '../Models/PageModel.js';
import { Service } from '../Models/ServiceModel.js';
import { Setting } from '../Models/SettingModel.js';
import { Test } from '../Models/TestModel.js';
import { TestCategory } from '../Models/TestCategoryModel.js';
import { Testimonial } from '../Models/TestimonialModel.js';
import { escapeRegex } from '../Common/Validate.js';

const imageModels = [
  [Department, ['image.publicId', 'seo.ogImage.publicId']],
  [Doctor, ['image.publicId', 'seo.ogImage.publicId']],
  [Gallery, ['image.publicId']],
  [
    Homepage,
    [
      'hero.image.publicId',
      'about.image.publicId',
      'seo.ogImage.publicId',
      'healthPackages.image.publicId',
    ],
  ],
  [Page, ['seo.ogImage.publicId']],
  [Service, ['image.publicId', 'seo.ogImage.publicId']],
  [Setting, ['logo.publicId', 'favicon.publicId']],
  [Test, ['image.publicId', 'seo.ogImage.publicId']],
  [TestCategory, ['image.publicId']],
  [Testimonial, ['image.publicId']],
];

export const ImageReferenceRepository = {
  async findReference(publicId) {
    const escapedPublicId = escapeRegex(publicId);
    const checks = imageModels.map(async ([model, paths]) => {
      const conditions = paths.map((path) => ({ [path]: publicId }));
      if (model === Page) {
        conditions.push(
          { 'content.en': { $regex: escapedPublicId, $options: 'i' } },
          { 'content.bn': { $regex: escapedPublicId, $options: 'i' } },
        );
      }
      const document = await model.exists({ $or: conditions });
      return document ? model.modelName : null;
    });
    const references = (await Promise.all(checks)).filter(Boolean);
    return references;
  },
};
