import { sendSuccess } from '../Utils/Response.js';
import { TranslationService } from '../Service/TranslationService.js';
import { recordActivity } from './ControllerUtils.js';

export const TranslationController = {
  async getPublic(req, res) {
    const result = await TranslationService.getPublic(req.validated.params.locale);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return sendSuccess(res, result, { message: 'Translation catalog loaded.' });
  },

  async getAdmin(_req, res) {
    const result = await TranslationService.getAdmin();
    return sendSuccess(res, result, { message: 'Translation catalogs loaded.' });
  },

  async update(req, res) {
    const result = await TranslationService.update(
      req.validated.body.messages,
      req.auth.user.id,
    );
    await recordActivity(req, {
      action: 'update',
      resource: 'translations',
      description: 'Updated English and Bangla translation catalogs.',
      metadata: { locales: ['en', 'bn'] },
    });
    return sendSuccess(res, result, { message: 'Translation catalogs updated.' });
  },
};
