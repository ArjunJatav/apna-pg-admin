import React, { useMemo } from 'react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { StatusChip } from '@/components/ui/StatusChip';
import { getComplaintStatusMeta, getWhatsAppStatusMeta } from '@/lib/formatters';
import type { AdminComplaint, AdminWhatsAppLog } from '@/types/admin';

interface ComplaintsSectionProps {
  complaints: AdminComplaint[];
  whatsAppLogs: AdminWhatsAppLog[];
  onResolveComplaint: (id: string) => void;
}

const WHATSAPP_COLUMNS: Array<TableColumn<AdminWhatsAppLog>> = [
  {
    key: 'template',
    header: 'Template',
    cellClassName: 'cell-strong',
    render: log => log.templateName,
  },
  { key: 'recipient', header: 'Recipient', render: log => log.recipientPhone },
  { key: 'property', header: 'Property', render: log => log.propertyName },
  { key: 'timestamp', header: 'Timestamp', render: log => log.createdAt },
  {
    key: 'delivery',
    header: 'Delivery',
    render: log => {
      const meta = getWhatsAppStatusMeta(log.status);
      return <StatusChip status={meta.tone} label={meta.label} />;
    },
  },
];

/** Displays escalated tenant complaints alongside WhatsApp Business delivery logs. */
export function ComplaintsSection({
  complaints,
  whatsAppLogs,
  onResolveComplaint,
}: ComplaintsSectionProps): React.JSX.Element {
  const complaintColumns = useMemo<Array<TableColumn<AdminComplaint>>>(
    () => [
      { key: 'title', header: 'Issue', cellClassName: 'cell-strong', render: c => c.title },
      { key: 'property', header: 'Property', render: c => c.propertyName },
      { key: 'tenant', header: 'Tenant', render: c => c.tenantName },
      { key: 'category', header: 'Category', render: c => c.category },
      {
        key: 'status',
        header: 'Status',
        render: c => {
          const meta = getComplaintStatusMeta(c.status);
          return <StatusChip status={meta.tone} label={meta.label} />;
        },
      },
      {
        key: 'action',
        header: 'Action',
        render: c =>
          c.status !== 'resolved' ? (
            <button
              type="button"
              className="primary-btn action-btn-sm"
              onClick={() => onResolveComplaint(c.id)}>
              Mark Resolved
            </button>
          ) : (
            '—'
          ),
      },
    ],
    [onResolveComplaint],
  );

  return (
    <>
      <DataTable
        title="Escalated Complaints"
        rows={complaints}
        columns={complaintColumns}
        getRowKey={c => c.id}
        emptyMessage="No complaints match your search."
      />

      <DataTable
        title="Official WhatsApp Business Logs"
        rows={whatsAppLogs}
        columns={WHATSAPP_COLUMNS}
        getRowKey={log => log.id}
        emptyMessage="No WhatsApp logs match your search."
      />
    </>
  );
}
