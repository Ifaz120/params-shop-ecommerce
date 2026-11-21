// Usage in a route:  router.post('/', validateRequest(createProductSchema), controller)
// The schema describes { body, query, params, cookies }; invalid input throws a ZodError,
// which the globalErrorHandler turns into a 400 response.
const validateRequest = (schema) => async (req, res, next) => {
  const parsed = await schema.parseAsync({
    body: req.body,
    query: req.query,
    params: req.params,
    cookies: req.cookies,
  });
  // Replace body with the cleaned/coerced version (unknown keys stripped).
  // (req.query is read-only in Express 5, so we only overwrite body.)
  if (parsed.body !== undefined) req.body = parsed.body;
  next();
};

export default validateRequest;
