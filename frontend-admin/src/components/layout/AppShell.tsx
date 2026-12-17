import React from 'react';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';

interface AppShellProps {
  sidebar: React.ReactNode;
  topbar: React.ReactNode;
  children: React.ReactNode;
}

/** Root liquid-glass application layout with ambient backdrop orbs and two-column grid. */
export function AppShell({ sidebar, topbar, children }: AppShellProps): React.JSX.Element {
  return (
    <AmbientBackdrop>
      <div className="admin-layout">
        <aside aria-label="Primary navigation">{sidebar}</aside>
        <main className="main-col">
          {topbar}
          {children}
        </main>
      </div>
    </AmbientBackdrop>
  );
}
