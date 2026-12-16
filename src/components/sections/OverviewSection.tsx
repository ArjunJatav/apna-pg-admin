import React from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatCard } from '@/components/ui/StatCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminMetrics, AdminProperty } from '@/types/admin';

interface OverviewSectionProps {
  metrics: AdminMetrics;
  properties: AdminProperty[];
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

/** Platform KPI summary cards and property performance breakdown. */
export function OverviewSection({ metrics, properties }: OverviewSectionProps): React.JSX.Element {
  return (
    <>
      <div className="stats-grid">
        <StatCard
          label="Active PG Properties"
          value={String(metrics.activePropertiesCount)}
          subtitle={`${metrics.ownersCount} registered owners`}
        />
        <StatCard
          label="Platform Occupancy"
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
        title="Property Performance"
        rows={properties}
        columns={OVERVIEW_COLUMNS}
        getRowKey={p => p.id}
        emptyMessage="No properties match your current search."
      />
    </>
  );
}
