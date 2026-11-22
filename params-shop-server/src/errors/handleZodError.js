// Turns a Zod validation error into our standard error shape.
export const handleZodError = (err) => ({
  statusCode: 400,
  message: 'Validation error',
  errorSources: err.issues.map((issue) => ({
    path: issue.path.at(-1) ?? '',
    message: issue.message,
  })),
});
