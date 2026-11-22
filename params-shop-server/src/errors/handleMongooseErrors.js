// Translators for the common errors Mongoose/MongoDB throw.

// Schema validation failed (e.g. a required field is missing).
export const handleValidationError = (err) => ({
  statusCode: 400,
  message: 'Validation error',
  errorSources: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
});

// An invalid ObjectId was passed, e.g. GET /products/abc
export const handleCastError = (err) => ({
  statusCode: 400,
  message: 'Invalid ID',
  errorSources: [{ path: err.path, message: `Invalid value: ${err.value}` }],
});

// A unique index was violated (code 11000), e.g. email already exists.
export const handleDuplicateError = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || '';
  return {
    statusCode: 409,
    message: 'Duplicate value',
    errorSources: [{ path: field, message: `${field} '${err.keyValue?.[field]}' already exists` }],
  };
};
