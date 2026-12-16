import React, { useMemo } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getPropertyStatusMeta } from '@/lib/formatters';
import type { AdminProperty } from '@/types/admin';

interface PropertiesSectionProps {
  properties: AdminProperty[];
  onToggleArchive: (id: string) => void;
}

/** Manages PG property inventory with archive/restore status controls. */
export function PropertiesSection({
  properties,
  onToggleArchive,
}: PropertiesSectionProps): React.JSX.Element {
  const columns = useMemo<Array<TableColumn<AdminProperty>>>(
    () => [
      { key: 'name', header: 'Property', cellClassName: 'cell-strong', render: p => p.name },
      { key: 'owner', header: 'Owner', render: p => p.ownerName },
      { key: 'city', header: 'City', render: p => p.city },
      { key: 'beds', header: 'Beds', render: p => `${p.occupiedBeds}/${p.totalBeds}` },
      { key: 'revenue', header: 'Revenue', render: p => formatInr(p.monthlyRevenue) },
      {
        key: 'status',
        header: 'Status',
        render: p => {
          const meta = getPropertyStatusMeta(p.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        render: p => (
          <button
            type="button"
            className="glass-pill action-btn-sm"
            onClick={() => onToggleArchive(p.id)}>
            {p.status === 'active' ? 'Archive' : 'Restore'}
          </button>
        ),
      },
    ],
    [onToggleArchive],
  );

  return (
    <DataTable
      title="All PG Properties"
      rows={properties}
      columns={columns}
      getRowKey={p => p.id}
      emptyMessage="No PG properties match your search."
    />
  );
}
