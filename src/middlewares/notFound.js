// Runs when no route matched the request.
import { status as httpStatus } from 'http-status';

const notFound = (req, res) => {
  res.status(httpStatus.NOT_FOUND).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export default notFound;
