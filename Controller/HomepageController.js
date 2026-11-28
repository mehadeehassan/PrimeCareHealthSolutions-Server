import { sendSuccess } from '../Utils/Response.js';
import { HomepageService } from '../Service/HomepageService.js';
import { recordActivity } from './ControllerUtils.js';

export const HomepageController = {
  async getPublic(_req, res) {
    const homepage = await HomepageService.getPublic();
    return sendSuccess(res, homepage, { message: 'Homepage loaded.' });
  },

  async getAdmin(_req, res) {
    const homepage = await HomepageService.getAdmin();
    return sendSuccess(res, homepage, { message: 'Homepage loaded.' });
  },

  async update(req, res) {
    const homepage = await HomepageService.update(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'update',
      resource: 'homepage',
      resourceId: String(homepage?._id || ''),
      description: 'Updated homepage content.',
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, homepage, { message: 'Homepage updated.' });
  },
};
