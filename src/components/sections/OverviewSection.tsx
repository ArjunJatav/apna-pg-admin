import React from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminMetrics, AdminProperty } from '@/types/admin';
import type { UserRole } from '@/types/auth';

interface OverviewSectionProps {
  metrics: AdminMetrics;
  properties: AdminProperty[];
  role: UserRole;
}

const OVERVIEW_COLUMNS: Array<TableColumn<AdminProperty>> = [
  { key: 'name', header: 'Property', cellClassName: 'cell-strong', render: p => p.name },
  { key: 'owner', header: 'Owner', render: p => p.ownerName },
  { key: 'city', header: 'City', render: p => p.city },
  {
    key: 'occupancy',
    header: 'Occupancy',
    render: p => `${p.occupiedBeds}/${p.totalBeds}`,
  },
  {
    key: 'revenue',
    header: 'Revenue',
    cellClassName: 'cell-strong',
    render: p => formatInr(p.monthlyRevenue),
  },
  {
    key: 'status',
    header: 'Status',
    render: p => {
      const meta = getPropertyStatusMeta(p.status);
      return <StatusChip status={meta.tone} label={meta.label} />;
    },
  },
];

/** Role-aware KPI summary cards and property performance breakdown. */
export function OverviewSection({
  metrics,
  properties,
  role,
}: OverviewSectionProps): React.JSX.Element {
  const isSuperAdmin = role === 'super_admin';
  const vacantBeds = Math.max(0, metrics.totalBeds - metrics.occupiedBeds);

  return (
    <>
      <div className="stats-grid">
        <StatCard
          label={isSuperAdmin ? 'Active PG Properties' : 'My Active Properties'}
          value={String(metrics.activePropertiesCount)}
          subtitle={
            isSuperAdmin
              ? `${metrics.ownersCount} registered owners`
              : `${vacantBeds} vacant beds available`
          }
        />
        <StatCard
          label={isSuperAdmin ? 'Platform Occupancy' : 'Property Occupancy'}
          value={`${metrics.occupancyPct}%`}
          subtitle={`${metrics.occupiedBeds} / ${metrics.totalBeds} beds filled`}
        />
        <StatCard
          label="Monthly Gross Volume"
          value={formatInr(metrics.mrr)}
          subtitle="Rent + Electricity + Mess"
        />
        <StatCard
          label="Pending Receivables"
          value={formatInr(metrics.pendingDue)}
          subtitle={`${metrics.openComplaintsCount} open complaints`}
        />
      </div>

      <DataTable
        title={isSuperAdmin ? 'Property Performance' : 'My Properties Performance'}
        rows={properties}
        columns={OVERVIEW_COLUMNS}
        getRowKey={p => p.id}
        emptyMessage="No properties match your current search."
      />
    </>
  );
}
