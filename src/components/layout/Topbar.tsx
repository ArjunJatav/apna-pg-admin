import React from 'react';
import { Moon, Search, Sun, X } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import type { ThemeMode } from '@/types/admin';

interface TopbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}

/** Top header bar containing global search input and light/dark theme switcher. */
export function Topbar({
  search,
  onSearchChange,
  themeMode,
  onToggleTheme,
}: TopbarProps): React.JSX.Element {
  return (
    <header>
      <GlassCard className="topbar">
        <div className="search-wrap">
          <Search size={16} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search properties, owners, tenants, bills, or complaints"
            className="glass-input glass-input-search"
            placeholder="Search properties, owners, tenants..."
            value={search}
            onChange={e => onSearchChange(e.target.value)}
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}>
              <X size={12} />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          className="glass-pill theme-toggle-btn"
          onClick={onToggleTheme}
          aria-label={`Switch to ${themeMode === 'light' ? 'dark' : 'light'} mode`}>
          {themeMode === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          <span>{themeMode === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
        </button>
      </GlassCard>
    </header>
  );
}
