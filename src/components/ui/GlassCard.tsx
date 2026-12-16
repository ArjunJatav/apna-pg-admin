import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
}

/** Translucent liquid-glass container surface. */
export function GlassCard({ children, className = '' }: GlassCardProps): React.JSX.Element {
  return <div className={`glass-surface ${className}`.trim()}>{children}</div>;
}
