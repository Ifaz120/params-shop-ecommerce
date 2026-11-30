// Reads one picture from a multipart/form-data request into memory (req.file).
// Nothing is written to the server's disk: the host's disk is not permanent anyway.
import multer from 'multer';
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import { MAX_IMAGE_BYTES, UPLOAD_FIELD } from './upload.constant.js';

const parse = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0, parts: 1 },
}).single(UPLOAD_FIELD);

const receiveImage = (req, res, next) =>
  parse(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      const mb = MAX_IMAGE_BYTES / 1024 / 1024;
      return next(new AppError(httpStatus.REQUEST_ENTITY_TOO_LARGE, `The picture is larger than ${mb} MB`));
    }
    // Anything else (two files, another field name, a broken body) is the sender's mistake.
    next(new AppError(httpStatus.BAD_REQUEST, `Send one picture in the "${UPLOAD_FIELD}" field`));
  });

export default receiveImage;
