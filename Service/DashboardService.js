import { DashboardRepository } from '../Repository/DashboardRepository.js';

export const DashboardService = {
  async getOverview() {
    const [counts, recentActivity, recentMessages] = await Promise.all([
      DashboardRepository.getCounts(),
      DashboardRepository.recentActivity(8),
      DashboardRepository.recentMessages(5),
    ]);
    return { counts, recentActivity, recentMessages };
  },
};
