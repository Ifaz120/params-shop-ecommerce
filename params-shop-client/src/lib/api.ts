// One small helper for every call to our Express API.
// Works in Server Components AND Client Components (it only uses the standard fetch).
//
//   const { data, meta } = await apiFetch<Product[]>('/products', { query: { page: 2 } });
//
// On success it returns { data, meta, message }.
// On failure it THROWS an ApiError, so callers don't have to check `success` every time.
import type { ApiErrorBody, ApiSuccess, ErrorSource, PaginationMeta } from '@/types/api';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

export class ApiError extends Error {
  status: number;
  errorSources: ErrorSource[];

  constructor(status: number, message: string, errorSources: ErrorSource[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // HTTP status: 400, 401, 404, 409...
    this.errorSources = errorSources; // per-field messages, handy for forms
  }
}

type QueryValue = string | number | boolean | undefined | null;

type ApiFetchOptions = Omit<RequestInit, 'body'> & {
  query?: Record<string, QueryValue>; // turned into ?key=value, empty values skipped
  body?: unknown; // plain object, sent as JSON
  token?: string; // access token -> "Authorization: Bearer <token>" (used from the login step on)
};

export const buildQueryString = (query: Record<string, QueryValue> = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

export async function apiFetch<T>(
  path: string,
  { query, body, token, headers, ...init }: ApiFetchOptions = {},
): Promise<{ data: T; meta?: PaginationMeta; message: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${buildQueryString(query)}`, {
      ...init,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      // Send/receive cookies (the refresh-token cookie) on cross-origin calls 3000 -> 5000.
      credentials: 'include',
    });
  } catch {
    // fetch itself only throws when the server can't be reached at all.
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  const json = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiErrorBody | null;

  if (!res.ok || !json || json.success === false) {
    const message = json?.message ?? `Request failed with status ${res.status}`;
    const sources = json && json.success === false ? json.errorSources : [];
    throw new ApiError(res.status, message, sources);
  }

  return { data: json.data, meta: json.meta, message: json.message };
}
