import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

interface StatCardProps {
  label: string;
  value: string;
  subtitle?: string;
}

/** Displays a single KPI figure with an optional contextual subtitle. */
export function StatCard({ label, value, subtitle }: StatCardProps): React.JSX.Element {
  return (
    <GlassCard className="stat-card">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {subtitle ? <span className="stat-subtitle">{subtitle}</span> : null}
    </GlassCard>
  );
}
