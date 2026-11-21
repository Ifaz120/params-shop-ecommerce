// Shapes of what our Express API sends back. They mirror the backend's
// sendResponse() and globalErrorHandler, so TypeScript knows exactly what to expect.

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// Success: { success: true, message, meta?, data }
export type ApiSuccess<T> = {
  success: true;
  message: string;
  meta?: PaginationMeta;
  data: T;
};

export type ErrorSource = { path: string | number; message: string };

// Error: { success: false, message, errorSources, stack? }
export type ApiErrorBody = {
  success: false;
  message: string;
  errorSources: ErrorSource[];
};
