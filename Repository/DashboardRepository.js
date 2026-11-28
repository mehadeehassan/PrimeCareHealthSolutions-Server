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
      doctors,
      publishedDoctors,
      departments,
      tests,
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
      Doctor.countDocuments({}),
      Doctor.countDocuments({ status: 'published' }),
      Department.countDocuments({}),
      Test.countDocuments({}),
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

    return {
      doctors: { total: doctors, published: publishedDoctors },
      departments,
      tests,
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
