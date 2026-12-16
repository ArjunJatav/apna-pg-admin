import React from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import { formatInr, getInvoiceStatusMeta } from '@/lib/formatters';
import type { AdminInvoice } from '@/types/admin';

interface BillingSectionProps {
  invoices: AdminInvoice[];
}

const BILLING_COLUMNS: Array<TableColumn<AdminInvoice>> = [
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

/** Displays monthly tenant invoices covering rent, electricity, and mess charges. */
export function BillingSection({ invoices }: BillingSectionProps): React.JSX.Element {
  return (
    <DataTable
      title="Monthly Invoices (Rent + Electricity + Mess)"
      rows={invoices}
      columns={BILLING_COLUMNS}
      getRowKey={i => i.id}
      emptyMessage="No invoices match your search."
    />
  );
}
