import React from 'react';

interface AppShellProps {
  sidebar: React.ReactNode;
  topbar: React.ReactNode;
  children: React.ReactNode;
}

/** Root liquid-glass application layout with ambient backdrop orbs and two-column grid. */
export function AppShell({ sidebar, topbar, children }: AppShellProps): React.JSX.Element {
  return (
    <div className="app-shell">
      <div className="orb orb-1" aria-hidden="true" />
      <div className="orb orb-2" aria-hidden="true" />
      <div className="orb orb-3" aria-hidden="true" />

      <div className="admin-layout">
        <aside aria-label="Primary navigation">{sidebar}</aside>
        <main className="main-col">
          {topbar}
          {children}
        </main>
      </div>
    </div>
  );
}
