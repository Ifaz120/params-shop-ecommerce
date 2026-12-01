'use client';
// CLIENT component: it needs onClick and localStorage, which only exist in the browser.
//
// It holds no React state on purpose. The current theme lives on <html data-theme="...">
// (set before the page paints by the script in layout.tsx), and CSS decides which icon shows.
// That way the server-rendered HTML and the browser always match (no hydration mismatch).
import { MoonIcon, SunIcon } from '@/components/icons';
import { THEME_COLORS } from '@/lib/theme';

export const THEME_STORAGE_KEY = 'theme';

export default function ThemeToggle() {
  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next; // daisyUI switches all colors based on this attribute
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[next]);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // storage can be blocked (private mode); the toggle still works for this visit
    }
  };

  return (
    <button type="button" onClick={toggleTheme} className="press btn btn-ghost btn-circle" aria-label="Toggle dark mode">
      {/* "dark:" here means data-theme="dark" (see @custom-variant in globals.css) */}
      <MoonIcon className="size-5 dark:hidden" />
      <SunIcon className="size-5 hidden dark:block" />
    </button>
  );
}
