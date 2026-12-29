import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '@/types/console';

interface ThemeToggleProps {
  themeMode: ThemeMode;
  onToggle: () => void;
}

/** Pill button toggling between light and dark monochrome liquid-glass themes. */
export function ThemeToggle({ themeMode, onToggle }: ThemeToggleProps): React.JSX.Element {
  return (
    <button
      type="button"
      className="glass-pill theme-toggle-btn"
      onClick={onToggle}
      aria-label={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} mode`}>
      {themeMode === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      <span>{themeMode === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
    </button>
  );
}
