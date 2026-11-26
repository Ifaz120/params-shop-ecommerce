// Where to go after logging in: the ?next= value, but ONLY if it is a page of this site.
// Otherwise a crafted link (/login?next=https://fake-shop.com) could send people elsewhere.
export const safeNext = (next: string | null) => {
  if (!next) return '/';
  const base = 'http://this-site.invalid';
  try {
    const url = new URL(next, base);
    const path = url.pathname + url.search + url.hash;
    const isAuthPage = url.pathname === '/login' || url.pathname === '/register';
    return url.origin === base && !path.startsWith('//') && !isAuthPage ? path : '/';
  } catch {
    return '/';
  }
};

// The login / register link that brings the visitor back to `next` afterwards.
export const authHref = (page: '/login' | '/register', next: string) =>
  next === '/' ? page : `${page}?next=${encodeURIComponent(next)}`;
