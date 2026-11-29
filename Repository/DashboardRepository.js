import { Doctor } from '../Models/DoctorModel.js';
import { Department } from '../Models/DepartmentModel.js';
import { Test } from '../Models/TestModel.js';
import { TestCategory } from '../Models/TestCategoryModel.js';
import { Service } from '../Models/ServiceModel.js';
import { Page } from '../Models/PageModel.js';
import { Gallery } from '../Models/GalleryModel.js';
import { Faq } from '../Models/FaqModel.js';
import { Testimonial } from '../Models/TestimonialModel.js';
import { ContactMessage } from '../Models/ContactMessageModel.js';
import { ActivityLog } from '../Models/ActivityLogModel.js';
import { UserRepository } from './UserRepository.js';

export const DashboardRepository = {
  async getCounts() {
    const [
      testMetrics,
      doctors,
      publishedDoctors,
      departments,
      testCategories,
      services,
      pages,
      gallery,
      faqs,
      testimonials,
      messages,
      newMessages,
      activityLogs,
      users,
      activeAdmins,
    ] = await Promise.all([
      Test.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            published: {
              $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] },
            },
            draft: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] } },
            archived: {
              $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 1, 0] },
            },
            available: {
              $sum: {
                $cond: [{ $eq: ['$availability', false] }, 0, 1],
              },
            },
            unavailable: {
              $sum: {
                $cond: [{ $eq: ['$availability', false] }, 1, 0],
              },
            },
          },
        },
      ]),
      Doctor.countDocuments({}),
      Doctor.countDocuments({ status: 'published' }),
      Department.countDocuments({}),
      TestCategory.countDocuments({}),
      Service.countDocuments({}),
      Page.countDocuments({}),
      Gallery.countDocuments({}),
      Faq.countDocuments({}),
      Testimonial.countDocuments({}),
      ContactMessage.countDocuments({}),
      ContactMessage.countDocuments({ status: 'new' }),
      ActivityLog.countDocuments({}),
      UserRepository.countAll(),
      UserRepository.countActiveAdmins(),
    ]);

    const tests = testMetrics[0] ?? {
      total: 0,
      published: 0,
      draft: 0,
      archived: 0,
      available: 0,
      unavailable: 0,
    };

    return {
      doctors: { total: doctors, published: publishedDoctors },
      departments,
      tests: tests.total,
      testStatuses: {
        published: tests.published,
        draft: tests.draft,
        archived: tests.archived,
      },
      testAvailability: {
        available: tests.available,
        unavailable: tests.unavailable,
      },
      testCategories,
      services,
      pages,
      gallery,
      faqs,
      testimonials,
      messages: { total: messages, new: newMessages },
      activityLogs,
      users: { total: users, activeAdmins },
    };
  },
  recentActivity(limit = 8) {
    return ActivityLog.find({}).sort({ createdAt: -1 }).limit(limit);
  },
  recentMessages(limit = 5) {
    return ContactMessage.find({}).sort({ createdAt: -1 }).limit(limit);
  },
};
