import { sendSuccess } from '../Utils/Response.js';
import { DashboardService } from '../Service/DashboardService.js';

export const DashboardController = {
  async overview(_req, res) {
    const overview = await DashboardService.getOverview();
    return sendSuccess(res, overview, { message: 'Dashboard loaded.' });
  },
};
