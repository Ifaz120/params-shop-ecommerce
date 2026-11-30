// SERVICE = checks the file and hands it to Cloudinary. Knows nothing about req/res.
import { v2 as cloudinary } from 'cloudinary';
import { status as httpStatus } from 'http-status';
import config from '../../config/index.js';
import AppError from '../../errors/AppError.js';
import { MAX_IMAGE_SIDE, UPLOAD_FOLDER } from './upload.constant.js';
import { imageTypeOf } from './upload.utils.js';

const { cloudName, apiKey, apiSecret } = config.cloudinary;
cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });

const sendToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: UPLOAD_FOLDER,
        resource_type: 'image',
        // Applied before storing: no huge originals (also drops the camera's hidden data, e.g. location).
        transformation: [{ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, crop: 'limit' }],
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });

const uploadImage = async (file) => {
  if (!file) throw new AppError(httpStatus.BAD_REQUEST, 'Choose a picture to upload');
  if (!imageTypeOf(file.buffer)) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Only JPG, PNG or WebP pictures can be uploaded');
  }
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Picture uploads are not set up on the server yet');
  }

  let result;
  try {
    result = await sendToCloudinary(file.buffer);
  } catch (error) {
    // The real reason goes to the server log only; it can mention account details.
    console.error('Cloudinary upload failed:', error?.message ?? error);
    throw new AppError(httpStatus.BAD_GATEWAY, 'The picture could not be uploaded. Please try again');
  }
  return { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height };
};

export const UploadServices = { uploadImage };
