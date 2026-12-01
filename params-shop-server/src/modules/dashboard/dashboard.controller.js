// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { DashboardServices } from './dashboard.service.js';

const getOverview = async (req, res) => {
  const overview = await DashboardServices.getOverview();
  sendResponse(res, { message: 'Dashboard overview retrieved', data: overview });
};

const getAnalytics = async (req, res) => {
  // The query is already validated; it arrives as text ("7"). undefined = the service's default.
  const days = req.query.days ? Number(req.query.days) : undefined;
  const analytics = await DashboardServices.getAnalytics(days);
  sendResponse(res, { message: 'Analytics retrieved', data: analytics });
};

export const DashboardControllers = { getOverview, getAnalytics };
