// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import { status as httpStatus } from 'http-status';
import sendResponse from '../../utils/sendResponse.js';
import { UploadServices } from './upload.service.js';

const uploadImage = async (req, res) => {
  const data = await UploadServices.uploadImage(req.file);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Picture uploaded', data });
};

export const UploadControllers = { uploadImage };
