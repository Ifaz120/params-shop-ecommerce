// Our own error type. Throw it anywhere when you know the HTTP status:
//   throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
class AppError extends Error {
  constructor(statusCode, message, stack = '') {
    super(message);
    this.statusCode = statusCode;
    if (stack) this.stack = stack;
    else Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
