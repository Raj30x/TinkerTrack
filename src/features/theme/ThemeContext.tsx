import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'tinkertrack-theme';
const MEDIA = '(prefers-color-scheme: dark)';

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia(MEDIA).matches ? 'dark' : 'light';
}

function getStoredTheme(): Theme | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY) as Theme | null;
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch { /* ignore */ }
  return null;
}

function apply(theme: Theme) {
  const root = document.documentElement;
  const resolved: ResolvedTheme = theme === 'system' ? getSystemTheme() : theme;
  root.classList.toggle('dark', resolved === 'dark');
  // Keep color-scheme in sync for native controls / scrollbars
  root.style.colorScheme = resolved;
}

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode; defaultTheme?: Theme }> = ({
  children,
  defaultTheme = 'system',
}) => {
  const [theme, setThemeRaw] = useState<Theme>(() => getStoredTheme() ?? defaultTheme);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    theme === 'system' ? getSystemTheme() : (theme as ResolvedTheme)
  );

  // Apply on mount + when theme changes (useLayoutEffect to reduce flash)
  useLayoutEffect(() => {
    apply(theme);
    setResolvedTheme(theme === 'system' ? getSystemTheme() : (theme as ResolvedTheme));
  }, [theme]);

  // Keep in sync with OS when in system mode
  useEffect(() => {
    if (theme !== 'system') return;
    const mql = window.matchMedia(MEDIA);
    const onChange = () => {
      apply('system');
      setResolvedTheme(getSystemTheme());
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch { /* ignore */ }
    setThemeRaw(next);
    apply(next);
    setResolvedTheme(next === 'system' ? getSystemTheme() : (next as ResolvedTheme));
  }, []);

  const toggle = useCallback(() => {
    // Toggle between light/dark (if system, toggle resolved value and switch to explicit)
    const current: ResolvedTheme = theme === 'system' ? getSystemTheme() : (theme as ResolvedTheme);
    setTheme(current === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme, toggle }), [theme, resolvedTheme, setTheme, toggle]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

/**
 * useTheme with safe fallback for tests / isolated renders.
 * When no provider is present (e.g. unit tests wrapping Header without ThemeProvider),
 * returns a no-op light theme instead of throwing.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  return {
    theme: 'light',
    resolvedTheme: 'light',
    setTheme: () => {},
    toggle: () => {},
  };
}

export default ThemeContext;
