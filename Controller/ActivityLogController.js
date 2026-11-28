import { sendSuccess } from '../Utils/Response.js';
import { ActivityLogService } from '../Service/ActivityLogService.js';

export const ActivityLogController = {
  async list(req, res) {
    const result = await ActivityLogService.list(req.validated.query);
    return sendSuccess(res, result.items, {
      message: 'Activity logs loaded.',
      pagination: result.pagination,
    });
  },

  async get(req, res) {
    const log = await ActivityLogService.getById(req.validated.params.id);
    return sendSuccess(res, log, { message: 'Activity log loaded.' });
  },
};
