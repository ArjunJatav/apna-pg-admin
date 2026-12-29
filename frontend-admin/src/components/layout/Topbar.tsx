import React from 'react';
import { LogOut, Search, X } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { ThemeMode } from '@/types/console';

interface TopbarProps {
  /** Null hides the search box, on pages without a list. */
  search: string | null;
  onSearchChange: (value: string) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export function Topbar({
  search,
  onSearchChange,
  themeMode,
  onToggleTheme,
  onSignOut,
}: TopbarProps): React.JSX.Element {
  return (
    <header>
      <GlassCard className="topbar">
        {search === null ? (
          <span className="brand-title">Apna PG</span>
        ) : (
          <div className="search-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search this page"
              className="glass-input glass-input-search"
              placeholder="Search name, phone, property…"
              value={search}
              onChange={event => onSearchChange(event.target.value)}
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
        )}
        <div className="topbar-actions">
          <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />
          {/* The menu has no room for this on a phone. */}
          <button
            type="button"
            className="glass-pill topbar-signout"
            aria-label="Sign out"
            onClick={onSignOut}>
            <LogOut size={16} />
          </button>
        </div>
      </GlassCard>
    </header>
  );
}
