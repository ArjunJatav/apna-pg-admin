import React from 'react';
import type { AdminSection } from '@/types/admin';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatCard } from '@/components/ui/StatCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminActivity, AdminDataset, AdminMetrics, AdminProperty } from '@/types/admin';
import type { UserRole } from '@/types/auth';

interface OverviewSectionProps {
  metrics: AdminMetrics;
  properties: AdminProperty[];
  role: UserRole;
  dataset: AdminDataset;
  onNavigate: (section: AdminSection) => void;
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
  dataset,
  onNavigate,
}: OverviewSectionProps): React.JSX.Element {
  const isSuperAdmin = role === 'super_admin';
  const activityColumns: Array<TableColumn<AdminActivity>> = [
    { key: 'activity', header: 'Activity', cellClassName: 'cell-strong', render: activity => activity.title },
    { key: 'details', header: 'Details', render: activity => activity.details },
    { key: 'time', header: 'When', render: activity => activity.occurredAt },
  ];

  return (
    <>
      <div className="stats-grid">
        <StatCard
          label="Total Properties"
          value={String(metrics.activePropertiesCount)}
          subtitle={isSuperAdmin ? `${metrics.ownersCount} registered owners` : 'Active properties'}
        />
        <StatCard label="Total Buildings" value={String(metrics.totalBuildings)} subtitle="Across your properties" />
        <StatCard label="Total Rooms" value={String(metrics.totalRooms)} subtitle="Configured rooms" />
        <StatCard label="Total Beds" value={String(metrics.totalBeds)} subtitle={`${metrics.occupancyPct}% occupancy`} />
        <StatCard label="Occupied Beds" value={String(metrics.occupiedBeds)} subtitle="Beds currently assigned" />
        <StatCard label="Available Beds" value={String(metrics.availableBeds)} subtitle="Ready for allocation" />
        <StatCard label="Total Active Tenants" value={String(metrics.activeTenantsCount)} subtitle="Currently checked in" />
        <StatCard label="Monthly Rent Collection" value={formatInr(metrics.monthlyRentCollected)} subtitle="Payments received this month" />
        <StatCard label="Pending Rent" value={formatInr(metrics.pendingDue)} subtitle="Outstanding invoice balance" />
        <StatCard label="Total Expenses" value={formatInr(metrics.totalExpenses)} subtitle="Expenses this month" />
        <StatCard label="Monthly Profit" value={formatInr(metrics.monthlyProfit)} subtitle="Collections less expenses" />
        <StatCard label="Upcoming Check-ins" value={String(metrics.upcomingCheckIns)} subtitle="Reservations not checked in" />
        <StatCard label="Upcoming Check-outs" value={String(metrics.upcomingCheckOuts)} subtitle="Within the next 7 days" />
        <StatCard label="Pending Complaints" value={String(metrics.openComplaintsCount)} subtitle="Open or being resolved" />
      </div>

      <GlassCard className="quick-actions-card">
        <div className="table-header-row">
          <h2 className="section-title">Quick Actions</h2>
        </div>
        <div className="quick-actions">
          {([
            ['properties', isSuperAdmin ? 'View properties' : 'Add / view properties'],
            ['inventory', isSuperAdmin ? 'Review inventory' : 'Manage buildings & beds'],
            ['tenants', isSuperAdmin ? 'Review tenants' : 'Onboard a tenant'],
            ['billing', isSuperAdmin ? 'Review rent' : 'Manage rent'],
            ['expenses', isSuperAdmin ? 'Review expenses' : 'Record an expense'],
          ] as const).map(([section, label]) => (
            <button
              type="button"
              key={section}
              className="primary-btn action-btn-sm"
              onClick={() => onNavigate(section)}>
              {label}
            </button>
          ))}
        </div>
      </GlassCard>

      <DataTable
        title="Recent Activities"
        rows={dataset.activities.slice(0, 8)}
        columns={activityColumns}
        getRowKey={activity => activity.id}
        emptyMessage="No recent activity."
      />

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
