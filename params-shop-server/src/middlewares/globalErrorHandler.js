// The ONE place where errors become HTTP responses.
// Express 5 automatically forwards errors thrown inside async handlers here,
// so controllers can simply `throw` (no try/catch or catchAsync wrapper needed).
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import config from '../config/index.js';
import AppError from '../errors/AppError.js';
import { handleZodError } from '../errors/handleZodError.js';
import {
  handleValidationError,
  handleCastError,
  handleDuplicateError,
} from '../errors/handleMongooseErrors.js';

// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = 'Something went wrong';
  let errorSources = [{ path: '', message }];

  if (err instanceof ZodError) {
    ({ statusCode, message, errorSources } = handleZodError(err));
  } else if (err instanceof mongoose.Error.ValidationError) {
    ({ statusCode, message, errorSources } = handleValidationError(err));
  } else if (err instanceof mongoose.Error.CastError) {
    ({ statusCode, message, errorSources } = handleCastError(err));
  } else if (err?.code === 11000) {
    ({ statusCode, message, errorSources } = handleDuplicateError(err));
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorSources = [{ path: '', message }];
  } else if (err instanceof Error) {
    message = err.message;
    errorSources = [{ path: '', message }];
  }

  res.status(statusCode).json({
    success: false,
    message,
    errorSources,
    stack: config.nodeEnv === 'development' ? err?.stack : undefined,
  });
};

export default globalErrorHandler;
