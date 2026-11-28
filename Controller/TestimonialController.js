import { sendSuccess, sendCreated, sendDeleted } from '../Utils/Response.js';
import { TestimonialService } from '../Service/TestimonialService.js';
import { documentId, recordActivity } from './ControllerUtils.js';

export const TestimonialController = {
  async listPublic(req, res) {
    const result = await TestimonialService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Testimonials loaded.',
      pagination: result.pagination,
    });
  },

  async listAdmin(req, res) {
    const result = await TestimonialService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Testimonials loaded.',
      pagination: result.pagination,
    });
  },

  async getAdmin(req, res) {
    const testimonial = await TestimonialService.get(req.validated.params.id);
    return sendSuccess(res, testimonial, { message: 'Testimonial loaded.' });
  },

  async create(req, res) {
    const testimonial = await TestimonialService.create(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'create',
      resource: 'testimonial',
      resourceId: documentId(testimonial),
      description: `Created testimonial from ${testimonial.name}.`,
    });
    return sendCreated(res, testimonial, 'Testimonial created.');
  },

  async update(req, res) {
    const testimonial = await TestimonialService.update(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'testimonial',
      resourceId: documentId(testimonial),
      description: `Updated testimonial from ${testimonial.name}.`,
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, testimonial, { message: 'Testimonial updated.' });
  },

  async delete(req, res) {
    const testimonial = await TestimonialService.delete(req.validated.params.id);
    await recordActivity(req, {
      action: 'delete',
      resource: 'testimonial',
      resourceId: documentId(testimonial),
      description: `Deleted testimonial from ${testimonial.name}.`,
    });
    return sendDeleted(res, 'Testimonial deleted.');
  },

  async setVisibility(req, res) {
    const testimonial = await TestimonialService.setVisibility(
      req.validated.params.id,
      req.validated.body.isVisible,
      req.auth.user,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'testimonial',
      resourceId: documentId(testimonial),
      description: `Set testimonial visibility to ${testimonial.isVisible}.`,
      metadata: { isVisible: testimonial.isVisible },
    });
    return sendSuccess(res, testimonial, { message: 'Testimonial visibility updated.' });
  },
};
