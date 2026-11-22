// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { SettingsServices } from './settings.service.js';

const getPublicSettings = async (req, res) => {
  const settings = await SettingsServices.getPublicSettings();
  sendResponse(res, { message: 'Store settings retrieved', data: settings });
};

const getAdminSettings = async (req, res) => {
  const settings = await SettingsServices.getSettings();
  sendResponse(res, { message: 'Store settings retrieved', data: settings });
};

const updateSettings = async (req, res) => {
  const settings = await SettingsServices.updateSettings(req.body);
  sendResponse(res, { message: 'Store settings updated', data: settings });
};

export const SettingsControllers = { getPublicSettings, getAdminSettings, updateSettings };
