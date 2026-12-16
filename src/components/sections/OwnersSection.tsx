import React, { useMemo } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import { getSubscriptionStatusMeta } from '@/lib/formatters';
import type { AdminOwner } from '@/types/admin';

interface OwnersSectionProps {
  owners: AdminOwner[];
  onCyclePlan: (id: string) => void;
}

/** Displays PG owners, subscription tiers, billing status, and plan-switching action. */
export function OwnersSection({ owners, onCyclePlan }: OwnersSectionProps): React.JSX.Element {
  const columns = useMemo<Array<TableColumn<AdminOwner>>>(
    () => [
      { key: 'name', header: 'Owner', cellClassName: 'cell-strong', render: o => o.name },
      { key: 'phone', header: 'Phone', render: o => o.phone },
      { key: 'properties', header: 'Properties', render: o => o.propertiesCount },
      { key: 'beds', header: 'Beds', render: o => o.totalBeds },
      { key: 'plan', header: 'Plan', cellClassName: 'cell-uppercase', render: o => o.plan },
      {
        key: 'billing',
        header: 'Billing',
        render: o => {
          const meta = getSubscriptionStatusMeta(o.subscriptionStatus);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        render: o => (
          <button
            type="button"
            className="primary-btn action-btn-sm"
            onClick={() => onCyclePlan(o.id)}>
            Switch Plan
          </button>
        ),
      },
    ],
    [onCyclePlan],
  );

  return (
    <DataTable
      title="PG Owners & Subscriptions"
      rows={owners}
      columns={columns}
      getRowKey={o => o.id}
      emptyMessage="No owners match your search."
    />
  );
}
