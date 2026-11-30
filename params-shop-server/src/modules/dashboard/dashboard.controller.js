// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { DashboardServices } from './dashboard.service.js';

const getOverview = async (req, res) => {
  const overview = await DashboardServices.getOverview();
  sendResponse(res, { message: 'Dashboard overview retrieved', data: overview });
};

export const DashboardControllers = { getOverview };
