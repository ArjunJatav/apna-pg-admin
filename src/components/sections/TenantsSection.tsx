import React, { useMemo } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getKycStatusMeta } from '@/lib/formatters';
import type { AdminTenant, KycStatus } from '@/types/admin';

interface TenantsSectionProps {
  tenants: AdminTenant[];
  onUpdateKyc: (id: string, status: Extract<KycStatus, 'verified' | 'rejected'>) => void;
}

/** Displays tenant directory with masked IDs and KYC verification actions. */
export function TenantsSection({ tenants, onUpdateKyc }: TenantsSectionProps): React.JSX.Element {
  const columns = useMemo<Array<TableColumn<AdminTenant>>>(
    () => [
      {
        key: 'tenant',
        header: 'Tenant',
        render: t => (
          <>
            <div className="cell-strong">{t.name}</div>
            <div className="cell-muted">{t.phone}</div>
          </>
        ),
      },
      {
        key: 'room',
        header: 'Property / Bed',
        render: t => `${t.propertyName} · ${t.roomBed}`,
      },
      { key: 'idMasked', header: 'ID (Masked)', render: t => t.idMasked },
      { key: 'rent', header: 'Rent', render: t => formatInr(t.monthlyRent) },
      {
        key: 'kyc',
        header: 'KYC',
        render: t => {
          const meta = getKycStatusMeta(t.kycStatus);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        render: t => (
          <div className="table-actions">
            <button
              type="button"
              className="primary-btn action-btn-sm"
              onClick={() => onUpdateKyc(t.id, 'verified')}>
              Verify
            </button>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              onClick={() => onUpdateKyc(t.id, 'rejected')}>
              Reject
            </button>
          </div>
        ),
      },
    ],
    [onUpdateKyc],
  );

  return (
    <DataTable
      title="Tenants & KYC Verification"
      rows={tenants}
      columns={columns}
      getRowKey={t => t.id}
      emptyMessage="No tenants match your search."
    />
  );
}
