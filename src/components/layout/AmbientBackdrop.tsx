import React from 'react';

/** Monochrome liquid-glass ambient backdrop wrapper with drifting orbs. */
export function AmbientBackdrop({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="app-shell">
      <div className="orb orb-1" aria-hidden="true" />
      <div className="orb orb-2" aria-hidden="true" />
      <div className="orb orb-3" aria-hidden="true" />
      {children}
    </div>
  );
}
