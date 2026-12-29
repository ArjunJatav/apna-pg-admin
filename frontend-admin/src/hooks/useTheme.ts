'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '@/types/console';

const THEME_STORAGE_KEY = 'apnapg_admin_theme';

function resolveInitialTheme(): ThemeMode {
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Manages light/dark theme state, DOM attribute sync, and localStorage persistence. */
export function useTheme() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const initial = resolveInitialTheme();
    setThemeMode(initial);
    document.documentElement.setAttribute('data-theme', initial);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    document.documentElement.setAttribute('data-theme', themeMode);
    window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
  }, [themeMode, isHydrated]);

  const toggleTheme = useCallback(() => {
    setThemeMode(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  return { themeMode, toggleTheme };
}
