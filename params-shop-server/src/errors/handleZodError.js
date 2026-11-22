// Turns a Zod validation error into our standard error shape.
// Zod paths look like ['body', 'shipping', 'insideDhakaFee'].
// We drop the first part (body / query / params / cookies) and join the rest with dots:
//   'shipping.insideDhakaFee', 'items.0.quantity', or just 'email' for top-level fields,
// so the frontend can show each message under the right form input.
export const handleZodError = (err) => ({
  statusCode: 400,
  message: 'Validation error',
  errorSources: err.issues.map((issue) => ({
    path: issue.path.slice(1).join('.'),
    message: issue.message,
  })),
});
