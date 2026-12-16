import React, { useMemo } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr, getInvoiceStatusMeta } from '@/lib/formatters';
import type { AdminInvoice } from '@/types/admin';

interface BillingSectionProps {
  invoices: AdminInvoice[];
  capabilities: RoleCapabilities;
  onMarkPaid: (id: string) => void;
}

/** Displays monthly tenant invoices with PG Owner payment recording controls. */
export function BillingSection({
  invoices,
  capabilities,
  onMarkPaid,
}: BillingSectionProps): React.JSX.Element {
  const columns = useMemo<Array<TableColumn<AdminInvoice>>>(() => {
    const base: Array<TableColumn<AdminInvoice>> = [
      { key: 'tenant', header: 'Tenant', cellClassName: 'cell-strong', render: i => i.tenantName },
      { key: 'property', header: 'Property', render: i => i.propertyName },
      { key: 'month', header: 'Month', render: i => i.billingMonth },
      { key: 'rent', header: 'Rent', render: i => formatInr(i.rent) },
      { key: 'electricity', header: 'Electricity', render: i => formatInr(i.electricity) },
      { key: 'mess', header: 'Mess', render: i => formatInr(i.mess) },
      { key: 'paid', header: 'Paid', render: i => formatInr(i.paidAmount) },
      {
        key: 'balance',
        header: 'Balance',
        cellClassName: 'cell-strong',
        render: i => formatInr(i.balanceDue),
      },
      {
        key: 'status',
        header: 'Status',
        render: i => {
          const meta = getInvoiceStatusMeta(i.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
    ];

    if (capabilities.canRecordInvoicePayment) {
      base.push({
        key: 'action',
        header: 'Collection',
        render: i =>
          i.status !== 'paid' ? (
            <button
              type="button"
              className="primary-btn action-btn-sm"
              onClick={() => onMarkPaid(i.id)}>
              Mark Paid
            </button>
          ) : (
            'Settled'
          ),
      });
    }

    return base;
  }, [capabilities.canRecordInvoicePayment, onMarkPaid]);

  return (
    <DataTable
      title="Monthly Invoices (Rent + Electricity + Mess)"
      rows={invoices}
      columns={columns}
      getRowKey={i => i.id}
      emptyMessage="No invoices match your search."
    />
  );
}
