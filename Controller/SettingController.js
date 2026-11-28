import { sendSuccess } from '../Utils/Response.js';
import { SettingService } from '../Service/SettingService.js';
import { recordActivity } from './ControllerUtils.js';

export const SettingController = {
  async getPublic(_req, res) {
    const settings = await SettingService.getPublic();
    return sendSuccess(res, settings, { message: 'Public settings loaded.' });
  },

  async getAdmin(_req, res) {
    const settings = await SettingService.getAdmin();
    return sendSuccess(res, settings, { message: 'Settings loaded.' });
  },

  async update(req, res) {
    const settings = await SettingService.update(req.validated.body, req.auth.user);
    await recordActivity(req, {
      action: 'settings_change',
      resource: 'settings',
      resourceId: String(settings._id),
      description: 'Updated system settings.',
      metadata: { fields: Object.keys(req.validated.body) },
    });
    return sendSuccess(res, settings, { message: 'Settings updated.' });
  },
};
